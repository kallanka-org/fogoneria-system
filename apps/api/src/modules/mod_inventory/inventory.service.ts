import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantContextService } from '../../common/context/tenant-context.service.js';
import { AuditService } from '../mod_audit/index.js';
import type { MovementsQueryDto } from './dto/movements-query.dto.js';
import type {
  CreateInventoryItemDto,
  CreateManualMovementDto,
  SaveRecipeDto,
} from './dto/inventory-write.dto.js';

/** Los insumos se mueven con 3 decimales (`Decimal(12,3)`). */
function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

export interface ConsumptionResult {
  /** `false` si la orden ya se había consumido o no tenía receta. */
  aplicado: boolean;
  /** Insumos con movimiento de salida. */
  insumos: number;
  /** Líneas de la comanda (platos) consideradas. */
  lineas: number;
  /** Platos de la comanda sin escandallo: no descuentan nada. */
  sinReceta: string[];
}

/**
 * Kardex automático por escandallo (AYCDS-11).
 *
 * Cuando la comanda pasa a `ENTREGADO` se descuentan los insumos de su receta:
 * por cada plato, `cantidad × escandallos_recetas.cantidad_por_plato`. Un combo
 * se expande a sus platos (`combos_platos.cantidad`) antes de explotar.
 *
 * Reglas:
 *  - **Idempotente**: si la orden ya tiene `SALIDA` en el kardex, no descuenta
 *    otra vez. El estado `ENTREGADO` no se repite, pero un reintento del
 *    cliente sí podría llegar.
 *  - **No bloquea por recetas faltantes**: un plato sin escandallo se omite y
 *    se reporta en `sinReceta`; la cocina no deja de servir por eso.
 *  - **El stock no baja de cero**: la base tiene un `CHECK` que lo prohíbe, así
 *    que el faltante queda como 0 y el movimiento registra lo consumido. El
 *    semáforo (AYCDS-13) lo muestra agotado.
 *  - **Sin transacción propia**: corre dentro de la transacción del request
 *    (AYCDS-22), así que si el descuento falla la entrega tampoco se confirma.
 */
@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly audit: AuditService,
  ) {}

  async consumeOrder(
    ordenId: string,
    actorId?: string | null,
  ): Promise<ConsumptionResult> {
    const orden = await this.prisma.scoped.ordenes.findFirst({
      where: { id: ordenId },
      select: {
        id: true,
        numero_orden: true,
        empresa_id: true,
        sucursal_id: true,
        detalles_orden: {
          select: { tipo: true, plato_id: true, combo_id: true, cantidad: true },
        },
      },
    });
    if (!orden) throw new NotFoundException('Orden no encontrada');

    const yaConsumida = await this.prisma.scoped.movimientos_inventario.count({
      where: { orden_id: orden.id, tipo: 'SALIDA' },
    });
    if (yaConsumida > 0) {
      return { aplicado: false, insumos: 0, lineas: 0, sinReceta: [] };
    }

    const platos = await this.expandirAPlatos(orden.detalles_orden);
    if (platos.size === 0) {
      return { aplicado: false, insumos: 0, lineas: 0, sinReceta: [] };
    }

    const recetas = await this.prisma.scoped.escandallos_recetas.findMany({
      where: { plato_id: { in: [...platos.keys()] } },
      select: { plato_id: true, insumo_id: true, cantidad_por_plato: true },
    });

    const porInsumo = new Map<string, number>();
    const conReceta = new Set<string>();
    for (const receta of recetas) {
      conReceta.add(receta.plato_id);
      const cantidad =
        (platos.get(receta.plato_id) ?? 0) * Number(receta.cantidad_por_plato);
      porInsumo.set(
        receta.insumo_id,
        round3((porInsumo.get(receta.insumo_id) ?? 0) + cantidad),
      );
    }

    const sinReceta = [...platos.keys()].filter((plato) => !conReceta.has(plato));
    if (porInsumo.size === 0) {
      this.logger.warn(
        `Comanda ${orden.numero_orden} sin escandallo: ${sinReceta.length} plato(s) sin receta`,
      );
      return { aplicado: false, insumos: 0, lineas: platos.size, sinReceta };
    }

    for (const [insumoId, cantidad] of porInsumo) {
      const stockResultante = await this.descontarStock(
        orden.empresa_id,
        orden.sucursal_id,
        insumoId,
        cantidad,
      );

      await this.prisma.scoped.movimientos_inventario.create({
        data: {
          empresa_id: orden.empresa_id,
          sucursal_id: orden.sucursal_id,
          insumo_id: insumoId,
          tipo: 'SALIDA',
          cantidad,
          stock_resultante: stockResultante,
          motivo: `Consumo ${orden.numero_orden}`,
          orden_id: orden.id,
          actor_id: actorId ?? this.tenantContext.get()?.userId ?? null,
        },
      });
    }

    await this.audit.record({
      empresaId: orden.empresa_id,
      sucursalId: orden.sucursal_id,
      usuarioId: actorId ?? this.tenantContext.get()?.userId ?? null,
      accion: 'kardex.consumo',
      entidad: 'ordenes',
      entidadId: orden.id,
      detalle: {
        numeroOrden: orden.numero_orden,
        insumos: porInsumo.size,
        lineas: platos.size,
        sinReceta,
      },
    });

    return {
      aplicado: true,
      insumos: porInsumo.size,
      lineas: platos.size,
      sinReceta,
    };
  }

  /**
   * Descuenta del stock sin bajar de cero.
   *
   * La base tiene un `CHECK` que prohíbe cantidades negativas, así que el
   * faltante se refleja como stock 0 y queda igualmente en el movimiento (la
   * diferencia se ve al reponer). Se usa **concurrencia optimista**: el
   * `updateMany` exige la cantidad leída, así que si otra comanda descontó en
   * medio se reintenta con el valor nuevo en vez de pisarlo.
   */
  private async descontarStock(
    empresaId: string,
    sucursalId: string,
    insumoId: string,
    cantidad: number,
  ): Promise<number> {
    for (let intento = 0; intento < 3; intento += 1) {
      const actual = await this.prisma.scoped.stocks_sucursal.findFirst({
        where: { sucursal_id: sucursalId, insumo_id: insumoId },
        select: { cantidad: true },
      });

      if (!actual) {
        // Primera vez que la sucursal mueve este insumo: nace en 0.
        try {
          await this.prisma.scoped.stocks_sucursal.create({
            data: {
              empresa_id: empresaId,
              sucursal_id: sucursalId,
              insumo_id: insumoId,
              cantidad: 0,
            },
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          continue;
        }
        return 0;
      }

      const stockActual = Number(actual.cantidad);
      const nuevo = Math.max(0, round3(stockActual - cantidad));

      const { count } = await this.prisma.scoped.stocks_sucursal.updateMany({
        where: { sucursal_id: sucursalId, insumo_id: insumoId, cantidad: stockActual },
        data: { cantidad: nuevo, updated_at: new Date() },
      });
      if (count > 0) return nuevo;
    }

    throw new Error(
      `No se pudo descontar el stock del insumo ${insumoId}: reintentos agotados`,
    );
  }

  /**
   * Explota la comanda a cantidades por plato. Un combo aporta la cantidad de
   * cada componente (`combos_platos.cantidad`) multiplicada por las unidades
   * pedidas.
   */
  private async expandirAPlatos(
    lineas: { tipo: string; plato_id: string | null; combo_id: string | null; cantidad: number }[],
  ): Promise<Map<string, number>> {
    const porPlato = new Map<string, number>();

    const comboIds = [
      ...new Set(
        lineas
          .filter((linea) => linea.tipo === 'COMBO' && linea.combo_id)
          .map((linea) => linea.combo_id as string),
      ),
    ];
    const componentes =
      comboIds.length > 0
        ? await this.prisma.scoped.combos_platos.findMany({
            where: { combo_id: { in: comboIds } },
            select: { combo_id: true, plato_id: true, cantidad: true },
          })
        : [];

    const porCombo = new Map<string, { plato_id: string; cantidad: number }[]>();
    for (const componente of componentes) {
      const lista = porCombo.get(componente.combo_id) ?? [];
      lista.push({ plato_id: componente.plato_id, cantidad: componente.cantidad });
      porCombo.set(componente.combo_id, lista);
    }

    for (const linea of lineas) {
      if (linea.tipo === 'PLATO' && linea.plato_id) {
        porPlato.set(
          linea.plato_id,
          (porPlato.get(linea.plato_id) ?? 0) + linea.cantidad,
        );
        continue;
      }
      if (linea.tipo === 'COMBO' && linea.combo_id) {
        for (const componente of porCombo.get(linea.combo_id) ?? []) {
          porPlato.set(
            componente.plato_id,
            (porPlato.get(componente.plato_id) ?? 0) +
              componente.cantidad * linea.cantidad,
          );
        }
      }
    }

    return porPlato;
  }

  /* --------------------------------- kardex -------------------------------- */

  /**
   * Kardex de la sucursal (AYCDS-24): movimientos con el insumo y el folio de la
   * comanda que los originó. Solo lectura.
   *
   * - Un rol con sucursal consulta la suya; `ADMIN_GLOBAL` la indica o ve todas.
   * - La ventana de fechas es opcional, pero el `limit` (máx. 500) siempre acota:
   *   sin él, un kardex viejo devolvería miles de filas.
   */
  async listMovements(query: MovementsQueryDto) {
    const sucursalId = this.sucursalDelAlcance(query.sucursalId);
    const limite = query.limit ?? 100;

    const where: Record<string, unknown> = {
      ...(sucursalId ? { sucursal_id: sucursalId } : {}),
      ...(query.insumoId ? { insumo_id: query.insumoId } : {}),
      ...(query.tipo ? { tipo: query.tipo } : {}),
    };
    if (query.desde || query.hasta) {
      const rango: Record<string, Date> = {};
      if (query.desde) rango.gte = new Date(`${query.desde}T00:00:00-05:00`);
      if (query.hasta) {
        const fin = new Date(`${query.hasta}T00:00:00-05:00`);
        rango.lt = new Date(fin.getTime() + 24 * 60 * 60 * 1000);
      }
      where.created_at = rango;
    }

    const filas = await this.prisma.scoped.movimientos_inventario.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limite,
      include: {
        insumos: { select: { id: true, nombre: true, unidad: true } },
        ordenes: { select: { numero_orden: true } },
      },
    });

    return {
      sucursalId,
      items: filas.map((fila) => ({
        id: fila.id,
        fecha: fila.created_at.toISOString(),
        tipo: fila.tipo,
        insumoId: fila.insumo_id,
        insumo: fila.insumos?.nombre ?? '',
        unidad: fila.insumos?.unidad ?? '',
        cantidad: Number(fila.cantidad ?? 0),
        stockResultante:
          fila.stock_resultante === null ? null : Number(fila.stock_resultante),
        motivo: fila.motivo,
        orden: fila.ordenes?.numero_orden ?? null,
      })),
    };
  }

  /* ---------------------- escritura: insumos, kardex y recetas ---------------------- */

  async createItem(dto: CreateInventoryItemDto) {
    const ctx = this.tenantContext.get();
    if (!ctx?.empresaId) throw new BadRequestException('Contexto de empresa requerido');
    const sucursalId = await this.resolveSucursalEscritura(dto.sucursalId);

    let insumo;
    try {
      insumo = await this.prisma.scoped.insumos.create({
        data: {
          empresa_id: ctx.empresaId,
          nombre: dto.nombre.trim(),
          categoria: dto.categoria?.trim() || 'General',
          unidad: dto.unidad.trim(),
          costo_promedio: round3(dto.costoPromedio ?? 0),
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(`Ya existe un insumo llamado "${dto.nombre.trim()}"`);
      }
      throw error;
    }

    const stockInicial = round3(dto.stockInicial ?? 0);
    const stockMinimo = round3(dto.stockMinimo ?? 0);

    await this.prisma.scoped.stocks_sucursal.create({
      data: {
        empresa_id: ctx.empresaId,
        sucursal_id: sucursalId,
        insumo_id: insumo.id,
        cantidad: stockInicial,
        stock_minimo: stockMinimo,
      },
    });

    if (stockInicial > 0) {
      await this.prisma.scoped.movimientos_inventario.create({
        data: {
          empresa_id: ctx.empresaId,
          sucursal_id: sucursalId,
          insumo_id: insumo.id,
          tipo: 'ENTRADA',
          cantidad: stockInicial,
          stock_resultante: stockInicial,
          motivo: 'Stock inicial',
          actor_id: ctx.userId ?? null,
        },
      });
    }

    await this.audit.record({
      empresaId: ctx.empresaId,
      sucursalId,
      usuarioId: ctx.userId ?? null,
      accion: 'inventario.insumo_creado',
      entidad: 'insumos',
      entidadId: insumo.id,
      detalle: { nombre: insumo.nombre, unidad: insumo.unidad, stockInicial, stockMinimo },
    });

    return {
      id: insumo.id,
      nombre: insumo.nombre,
      categoria: insumo.categoria,
      unidad: insumo.unidad,
      costoPromedio: Number(insumo.costo_promedio),
      cantidad: stockInicial,
      stockMinimo,
      sucursalId,
    };
  }

  async createManualMovement(dto: CreateManualMovementDto) {
    const ctx = this.tenantContext.get();
    if (!ctx?.empresaId) throw new BadRequestException('Contexto de empresa requerido');
    const sucursalId = await this.resolveSucursalEscritura(dto.sucursalId);

    const insumo = await this.prisma.scoped.insumos.findFirst({
      where: { id: dto.insumoId, deleted_at: null },
      select: { id: true, nombre: true, unidad: true },
    });
    if (!insumo) throw new NotFoundException('Insumo no encontrado');

    if (dto.tipo !== 'AJUSTE' && dto.cantidad <= 0) {
      throw new BadRequestException('La cantidad debe ser mayor a 0');
    }

    const cantidad = round3(dto.cantidad);
    let actual = 0;
    let resultante = 0;
    let aplicado = false;

    for (let intento = 0; intento < 3; intento += 1) {
      let stockRow = await this.prisma.scoped.stocks_sucursal.findFirst({
        where: { sucursal_id: sucursalId, insumo_id: insumo.id },
        select: { cantidad: true },
      });
      if (!stockRow) {
        try {
          stockRow = await this.prisma.scoped.stocks_sucursal.create({
            data: {
              empresa_id: ctx.empresaId,
              sucursal_id: sucursalId,
              insumo_id: insumo.id,
              cantidad: 0,
              stock_minimo: 0,
            },
            select: { cantidad: true },
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          continue;
        }
      }

      actual = Number(stockRow.cantidad);
      if (dto.tipo !== 'ENTRADA' && dto.tipo !== 'AJUSTE' && cantidad > actual) {
        throw new ConflictException(
          `Stock insuficiente: disponible ${round3(actual)} ${insumo.unidad}`,
        );
      }

      resultante =
        dto.tipo === 'ENTRADA'
          ? round3(actual + cantidad)
          : dto.tipo === 'AJUSTE'
            ? round3(Math.max(0, cantidad))
            : round3(actual - cantidad);

      // Condición optimista sobre la cantidad leída: dos movimientos
      // simultáneos no deben pisarse. Si otra transacción ganó, se reintenta.
      const { count } = await this.prisma.scoped.stocks_sucursal.updateMany({
        where: {
          sucursal_id: sucursalId,
          insumo_id: insumo.id,
          cantidad: actual,
        },
        data: { cantidad: resultante, updated_at: new Date() },
      });
      if (count > 0) {
        aplicado = true;
        break;
      }
    }

    if (!aplicado) {
      throw new ConflictException(
        'El stock cambió mientras registrabas el movimiento. Vuelve a intentarlo.',
      );
    }

    const mov = await this.prisma.scoped.movimientos_inventario.create({
      data: {
        empresa_id: ctx.empresaId,
        sucursal_id: sucursalId,
        insumo_id: insumo.id,
        tipo: dto.tipo,
        cantidad,
        stock_resultante: resultante,
        motivo: dto.motivo.trim(),
        actor_id: ctx.userId ?? null,
      },
    });

    await this.audit.record({
      empresaId: ctx.empresaId,
      sucursalId,
      usuarioId: ctx.userId ?? null,
      accion: 'inventario.movimiento',
      entidad: 'movimientos_inventario',
      entidadId: mov.id,
      detalle: {
        insumo: insumo.nombre,
        tipo: dto.tipo,
        cantidad,
        stockAnterior: actual,
        stockResultante: resultante,
        motivo: dto.motivo.trim(),
      },
    });

    return {
      id: mov.id,
      fecha: mov.created_at.toISOString(),
      tipo: mov.tipo,
      insumoId: insumo.id,
      insumo: insumo.nombre,
      unidad: insumo.unidad,
      cantidad,
      stockResultante: resultante,
      motivo: mov.motivo,
      orden: null,
    };
  }

  async listRecipes() {
    const platos = await this.prisma.scoped.platos.findMany({
      where: { deleted_at: null },
      orderBy: { nombre: 'asc' },
      select: {
        id: true,
        sku: true,
        nombre: true,
        costo_real: true,
        activo: true,
        escandallos_recetas: {
          include: {
            insumos: { select: { id: true, nombre: true, unidad: true, costo_promedio: true } },
          },
        },
      },
    });

    return {
      items: platos.map((p) => ({
        platoId: p.id,
        sku: p.sku,
        nombre: p.nombre,
        activo: p.activo,
        costoReal: Number(p.costo_real ?? 0),
        lineas: p.escandallos_recetas.map((r) => ({
          insumoId: r.insumo_id,
          insumo: r.insumos.nombre,
          unidad: r.unidad || r.insumos.unidad,
          cantidadPorPlato: Number(r.cantidad_por_plato),
          costoPromedio: Number(r.insumos.costo_promedio ?? 0),
        })),
      })),
    };
  }

  async saveRecipe(platoId: string, dto: SaveRecipeDto) {
    const ctx = this.tenantContext.get();
    if (!ctx?.empresaId) throw new BadRequestException('Contexto de empresa requerido');

    const plato = await this.prisma.scoped.platos.findFirst({
      where: { id: platoId, deleted_at: null },
      select: { id: true, nombre: true },
    });
    if (!plato) throw new NotFoundException('Plato no encontrado');

    // Consolida duplicados si llegan repetidos por insumoId.
    const porInsumo = new Map<string, { cantidad: number; unidad?: string }>();
    for (const linea of dto.lineas) {
      const prev = porInsumo.get(linea.insumoId);
      porInsumo.set(linea.insumoId, {
        cantidad: round3((prev?.cantidad ?? 0) + linea.cantidadPorPlato),
        unidad: linea.unidad ?? prev?.unidad,
      });
    }

    const insumoIds = [...porInsumo.keys()];
    const insumos =
      insumoIds.length > 0
        ? await this.prisma.scoped.insumos.findMany({
            where: { id: { in: insumoIds }, deleted_at: null },
            select: { id: true, unidad: true, costo_promedio: true },
          })
        : [];
    if (insumos.length !== insumoIds.length) {
      throw new BadRequestException('Uno o más insumos no existen en tu empresa');
    }
    const insumoMap = new Map(insumos.map((i) => [i.id, i]));

    await this.prisma.scoped.escandallos_recetas.deleteMany({
      where: { plato_id: plato.id },
    });

    let costoCalculado = 0;
    if (insumoIds.length > 0) {
      const rows = insumoIds.map((insumoId) => {
        const entry = porInsumo.get(insumoId)!;
        const info = insumoMap.get(insumoId)!;
        costoCalculado += entry.cantidad * Number(info.costo_promedio ?? 0);
        return {
          plato_id: plato.id,
          insumo_id: insumoId,
          cantidad_por_plato: entry.cantidad,
          unidad: entry.unidad?.trim() || info.unidad,
        };
      });
      await this.prisma.scoped.escandallos_recetas.createMany({ data: rows });
    }

    const costoReal = Math.round(costoCalculado * 100) / 100;
    await this.prisma.scoped.platos.updateMany({
      where: { id: plato.id },
      data: { costo_real: costoReal },
    });

    await this.audit.record({
      empresaId: ctx.empresaId,
      sucursalId: ctx.sucursalId ?? null,
      usuarioId: ctx.userId ?? null,
      accion: 'inventario.escandallo_guardado',
      entidad: 'platos',
      entidadId: plato.id,
      detalle: { plato: plato.nombre, insumos: insumoIds.length, costoReal },
    });

    return { platoId: plato.id, insumos: insumoIds.length, costoReal };
  }

  private async resolveSucursalEscritura(solicitada?: string): Promise<string> {
    const scope = this.sucursalDelAlcance(solicitada);
    if (!scope) {
      throw new BadRequestException(
        'Indica sucursalId: tu usuario no está atado a una sucursal',
      );
    }
    if (this.tenantContext.get()?.sucursalId) return scope;
    // ADMIN_GLOBAL: la sucursal pedida debe ser de su empresa (RLS ya acota).
    const sucursal = await this.prisma.scoped.sucursales.findFirst({
      where: { id: scope, deleted_at: null },
      select: { id: true },
    });
    if (!sucursal) throw new NotFoundException('Sucursal no encontrada');
    return sucursal.id;
  }

  /** Rol con sucursal: solo la suya. Admin: la indicada o todas. */
  private sucursalDelAlcance(solicitada?: string): string | null {
    const delToken = this.tenantContext.get()?.sucursalId ?? null;
    if (delToken) {
      if (solicitada && solicitada !== delToken) {
        throw new BadRequestException(
          'El token está atado a otra sucursal: no se puede indicar sucursalId',
        );
      }
      return delToken;
    }
    return solicitada ?? null;
  }
}

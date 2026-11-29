/**
 * Cliente del módulo Inventario (semáforo, insumos, kardex y escandallos).
 */

import { createClient, queryString } from '@fogoneria/sdk';
import {
  etiquetaTipoMovimiento,
  movimientoCantidadLabel,
  resumenStock,
  type EstadoStock,
  type EstadoStockSucursal,
  type FiltroMovimientos,
  type InsumoStock,
  type MovimientoInventario,
  type ResumenStock,
} from '@fogoneria/contracts/mod_inventory';
import { fmtDateTime } from '@/lib/domain';
import type { StockMovement } from '@/lib/erp';

export const inventarioClient = createClient({ baseUrl: '/api/backend' });

export type ListarMovimientosParams = FiltroMovimientos & {
  signal?: AbortSignal;
};

export type KardexApi = {
  sucursalId: string | null;
  items: MovimientoInventario[];
};

export type CrearInsumoInput = {
  nombre: string;
  categoria?: string;
  unidad: string;
  costoPromedio?: number;
  stockInicial?: number;
  stockMinimo?: number;
  sucursalId?: string;
};

export type RegistrarMovimientoInput = {
  insumoId: string;
  tipo: 'ENTRADA' | 'SALIDA' | 'AJUSTE' | 'MERMA';
  cantidad: number;
  motivo: string;
  sucursalId?: string;
};

export type LineaRecetaApi = {
  insumoId: string;
  insumo: string;
  unidad: string;
  cantidadPorPlato: number;
  costoPromedio: number;
};

export type RecetaPlatoApi = {
  platoId: string;
  sku: string | null;
  nombre: string;
  activo: boolean;
  costoReal: number;
  lineas: LineaRecetaApi[];
};

export const inventarioApi = {
  async stock(
    params: { sucursalId?: string; estado?: EstadoStock; signal?: AbortSignal } = {},
  ): Promise<EstadoStockSucursal> {
    return inventarioClient.get<EstadoStockSucursal>(
      `/inventory/stock${queryString({
        sucursalId: params.sucursalId,
        estado: params.estado,
      })}`,
      { signal: params.signal },
    );
  },

  async crearInsumo(input: CrearInsumoInput) {
    return inventarioClient.post<{
      id: string;
      nombre: string;
      categoria: string | null;
      unidad: string;
      costoPromedio: number;
      cantidad: number;
      stockMinimo: number;
      sucursalId: string;
    }>('/inventory/items', input);
  },

  async movimientos(params: ListarMovimientosParams = {}): Promise<KardexApi> {
    return inventarioClient.get<KardexApi>(
      `/inventory/movements${queryString({
        sucursalId: params.sucursalId,
        insumoId: params.insumoId,
        tipo: params.tipo,
        desde: params.desde,
        hasta: params.hasta,
        limit: params.limit,
      })}`,
      { signal: params.signal },
    );
  },

  async registrarMovimiento(input: RegistrarMovimientoInput): Promise<MovimientoInventario> {
    return inventarioClient.post<MovimientoInventario>('/inventory/movements', input);
  },

  async listarRecetas(signal?: AbortSignal): Promise<{ items: RecetaPlatoApi[] }> {
    return inventarioClient.get<{ items: RecetaPlatoApi[] }>('/inventory/recipes', { signal });
  },

  async guardarReceta(
    platoId: string,
    lineas: { insumoId: string; cantidadPorPlato: number; unidad?: string }[],
  ): Promise<{ platoId: string; insumos: number; costoReal: number }> {
    return inventarioClient.put<{ platoId: string; insumos: number; costoReal: number }>(
      `/inventory/recipes/${platoId}`,
      { lineas },
    );
  },
};

/** Semáforo listo para pintar: usa el resumen del servidor o lo recalcula. */
export function semaforoDeStock(stock: {
  items: readonly Pick<InsumoStock, 'estado'>[];
  resumen?: ResumenStock;
}): ResumenStock {
  return stock.resumen ?? resumenStock(stock.items);
}

/** Fila del kardex para la tabla (compatible con StockMovement). */
export function kardexRowFromApi(
  movimiento: MovimientoInventario,
  indice: number,
): StockMovement & { stockResultante?: string; rawType?: string } {
  const etiqueta = etiquetaTipoMovimiento(movimiento.tipo);
  return {
    id: indice + 1,
    datetime: fmtDateTime(movimiento.fecha),
    type: etiqueta === 'Merma' ? 'Ajuste' : etiqueta,
    rawType: etiqueta,
    ingredient: movimiento.insumo,
    qty: movimientoCantidadLabel(movimiento),
    stockResultante:
      movimiento.stockResultante != null
        ? `${movimiento.stockResultante} ${movimiento.unidad}`.trim()
        : '—',
    reason:
      movimiento.motivo ??
      (movimiento.orden ? `Comanda ${movimiento.orden}` : 'Sin motivo'),
  };
}

export type { EstadoStock, InsumoStock, MovimientoInventario, ResumenStock };

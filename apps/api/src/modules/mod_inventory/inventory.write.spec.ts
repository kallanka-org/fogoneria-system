import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it, vi } from 'vitest';
import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';
import {
  CreateInventoryItemDto,
  CreateManualMovementDto,
  SaveRecipeDto,
} from './dto/inventory-write.dto.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { TenantContextService } from '../../common/context/tenant-context.service.js';
import type { AuditService } from '../mod_audit/index.js';

describe('InventoryService escritura (items, movimientos, recetas) y DTOs', () => {
  function build(tenant: Record<string, unknown> = { empresaId: 'e1', sucursalId: 's1', userId: 'u1' }) {
    const prisma = {
      scoped: {
        insumos: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findMany: vi.fn(),
        },
        stocks_sucursal: {
          create: vi.fn(),
          findFirst: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        movimientos_inventario: {
          create: vi.fn().mockResolvedValue({
            id: 'm1',
            created_at: new Date('2026-11-28T12:00:00Z'),
            tipo: 'ENTRADA',
            motivo: 'Compra',
          }),
        },
        platos: {
          findMany: vi.fn().mockResolvedValue([]),
          findFirst: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        escandallos_recetas: {
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          createMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        sucursales: {
          findFirst: vi.fn().mockResolvedValue({ id: 's1' }),
        },
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const service = new InventoryService(
      prisma as unknown as PrismaService,
      { get: () => tenant } as unknown as TenantContextService,
      audit as unknown as AuditService,
    );
    return { prisma, audit, service };
  }

  it('valida DTOs de escritura de inventario', async () => {
    const item = plainToInstance(CreateInventoryItemDto, {
      nombre: 'Ají limo',
      unidad: 'kg',
      stockInicial: '5',
      stockMinimo: '1',
      costoPromedio: '12',
    });
    expect(await validate(item)).toHaveLength(0);

    const mov = plainToInstance(CreateManualMovementDto, {
      insumoId: '11111111-1111-4111-8111-111111111111',
      tipo: 'ENTRADA',
      cantidad: '3',
      motivo: 'Compra proveedor',
    });
    expect(await validate(mov)).toHaveLength(0);

    const rec = plainToInstance(SaveRecipeDto, {
      lineas: [{ insumoId: '11111111-1111-4111-8111-111111111111', cantidadPorPlato: '0.25' }],
    });
    expect(await validate(rec)).toHaveLength(0);
  });

  it('createItem crea insumo, stock inicial y maneja duplicado 409', async () => {
    const { prisma, service } = build({ empresaId: 'e1', sucursalId: null, userId: 'u1' });
    prisma.scoped.insumos.create.mockResolvedValueOnce({
      id: 'i1',
      nombre: 'Ají',
      categoria: 'General',
      unidad: 'kg',
      costo_promedio: '10',
    });

    const res = await service.createItem({
      nombre: 'Ají',
      unidad: 'kg',
      stockInicial: 5,
      stockMinimo: 2,
      sucursalId: 's1',
    });
    expect(res.cantidad).toBe(5);
    expect(prisma.scoped.movimientos_inventario.create).toHaveBeenCalledOnce();

    prisma.scoped.insumos.create.mockRejectedValueOnce({ code: 'P2002' });
    await expect(
      service.createItem({ nombre: 'Ají', unidad: 'kg', sucursalId: 's1' }),
    ).rejects.toBeInstanceOf(ConflictException);
    prisma.scoped.insumos.create.mockRejectedValueOnce(new Error('db err'));
    await expect(
      service.createItem({ nombre: 'Ají', unidad: 'kg', sucursalId: 's1' }),
    ).rejects.toThrow('db err');

    // Sin sucursal abierta
    prisma.scoped.sucursales.findFirst.mockResolvedValueOnce(null);
    await expect(service.createItem({ nombre: 'Sal', unidad: 'kg' })).rejects.toBeInstanceOf(
      BadRequestException,
    );

    // Sin contexto de empresa
    const noCtx = build({});
    await expect(noCtx.service.createItem({ nombre: 'Sal', unidad: 'kg' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      noCtx.service.createManualMovement({ insumoId: 'i1', tipo: 'ENTRADA', cantidad: 1, motivo: 'x' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(noCtx.service.saveRecipe('p1', { lineas: [] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('createManualMovement soporta ENTRADA, MERMA, AJUSTE y valida 404/400', async () => {
    const { prisma, service } = build();
    prisma.scoped.insumos.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createManualMovement({ insumoId: 'i1', tipo: 'ENTRADA', cantidad: 5, motivo: 'Compra' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.scoped.insumos.findFirst.mockResolvedValue({ id: 'i1', nombre: 'Ají', unidad: 'kg' });
    await expect(
      service.createManualMovement({ insumoId: 'i1', tipo: 'MERMA', cantidad: 0, motivo: 'Vencido' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.scoped.stocks_sucursal.findFirst.mockResolvedValueOnce(null);
    prisma.scoped.stocks_sucursal.create.mockResolvedValueOnce({ cantidad: '0', stock_minimo: '0' });
    const entrada = await service.createManualMovement({
      insumoId: 'i1',
      tipo: 'ENTRADA',
      cantidad: 10,
      motivo: 'Compra',
    });
    expect(entrada.stockResultante).toBe(10);

    prisma.scoped.stocks_sucursal.findFirst.mockResolvedValue({ cantidad: '10', stock_minimo: '2' });
    const ajuste = await service.createManualMovement({
      insumoId: 'i1',
      tipo: 'AJUSTE',
      cantidad: 7,
      motivo: 'Conteo',
    });
    expect(ajuste.stockResultante).toBe(7);

    const merma = await service.createManualMovement({
      insumoId: 'i1',
      tipo: 'MERMA',
      cantidad: 3,
      motivo: 'Merma',
    });
    expect(merma.stockResultante).toBe(7);

    prisma.scoped.stocks_sucursal.findFirst.mockResolvedValueOnce({ cantidad: '2' });
    await expect(
      service.createManualMovement({
        insumoId: 'i1',
        tipo: 'SALIDA',
        cantidad: 5,
        motivo: 'Sin stock',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('listRecipes y saveRecipe guardan escandallo y calculan costoReal', async () => {
    const { prisma, service } = build();
    prisma.scoped.platos.findMany.mockResolvedValue([
      {
        id: 'p1',
        sku: 'LOM',
        nombre: 'Lomo',
        activo: true,
        costo_real: '12.50',
        escandallos_recetas: [
          {
            insumo_id: 'i1',
            unidad: 'kg',
            cantidad_por_plato: '0.25',
            insumos: { id: 'i1', nombre: 'Lomo fino', unidad: 'kg', costo_promedio: '50' },
          },
        ],
      },
    ]);
    const list = await service.listRecipes();
    expect(list.items[0]?.lineas[0]?.cantidadPorPlato).toBe(0.25);

    prisma.scoped.platos.findFirst.mockResolvedValueOnce(null);
    await expect(service.saveRecipe('p-x', { lineas: [] })).rejects.toBeInstanceOf(NotFoundException);

    prisma.scoped.platos.findFirst.mockResolvedValue({ id: 'p1', nombre: 'Lomo' });
    prisma.scoped.insumos.findMany.mockResolvedValueOnce([]);
    await expect(
      service.saveRecipe('p1', { lineas: [{ insumoId: 'i1', cantidadPorPlato: 0.2 }] }),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.scoped.insumos.findMany.mockResolvedValueOnce([
      { id: 'i1', unidad: 'kg', costo_promedio: '40' },
    ]);
    const saved = await service.saveRecipe('p1', {
      lineas: [
        { insumoId: 'i1', cantidadPorPlato: 0.25 },
        { insumoId: 'i1', cantidadPorPlato: 0.25 },
      ],
    });
    expect(saved.costoReal).toBe(20);
  });

  it('InventoryController delega los endpoints de escritura al servicio', async () => {
    const mock = {
      createItem: vi.fn(),
      createManualMovement: vi.fn(),
      listRecipes: vi.fn(),
      saveRecipe: vi.fn(),
    };
    const controller = new InventoryController(
      {} as never,
      mock as unknown as InventoryService,
    );
    await controller.createItem({ nombre: 'Sal', unidad: 'kg' });
    await controller.createMovement({ insumoId: 'i1', tipo: 'ENTRADA', cantidad: 1, motivo: 'ok' });
    await controller.recipes();
    await controller.saveRecipe('p1', { lineas: [] });
    expect(mock.createItem).toHaveBeenCalledOnce();
    expect(mock.createManualMovement).toHaveBeenCalledOnce();
    expect(mock.listRecipes).toHaveBeenCalledOnce();
    expect(mock.saveRecipe).toHaveBeenCalledOnce();
  });
});

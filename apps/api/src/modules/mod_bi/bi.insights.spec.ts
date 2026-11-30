import { describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import { BiController } from './bi.controller.js';
import { BiService } from './bi.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { TenantContextService } from '../../common/context/tenant-context.service.js';

describe('BiService.insights & BiController.insights', () => {
  it('agrega ordenes, ticket promedio, mermas, horas, categorias, canales, gastos y meseros', async () => {
    const queryRawUnsafe = vi
      .fn()
      .mockResolvedValueOnce([{ n_ordenes: '4', ventas: '200.00' }])
      .mockResolvedValueOnce([{ mermas_costo: '12.50' }])
      .mockResolvedValueOnce([{ hora: '13', ordenes: '3', ventas: '150.00' }])
      .mockResolvedValueOnce([{ categoria: 'Parrillas', unidades: '5', ingresos: '180.00' }])
      .mockResolvedValueOnce([{ canal: 'MESA', ordenes: '4', ventas: '200.00' }])
      .mockResolvedValueOnce([{ categoria: 'INSUMOS', monto: '80.00' }])
      .mockResolvedValueOnce([
        { mesero_id: 'u-1', nombre: 'Ana', ordenes: '3', ventas: '150.00', propinas: '15.00' },
        { mesero_id: null, nombre: null, ordenes: '0', ventas: '0', propinas: '0' },
      ]);

    const service = new BiService(
      { rls: { $queryRawUnsafe: queryRawUnsafe } } as unknown as PrismaService,
      { get: () => ({ empresaId: 'e1', sucursalId: null }) } as unknown as TenantContextService,
      { get: () => 'fogoneria' } as unknown as ConfigService,
    );

    const res = await service.insights({ desde: '2026-11-01', hasta: '2026-11-07' });
    expect(res.ordenes).toBe(4);
    expect(res.ticketPromedio).toBe(50);
    expect(res.mermasCosto).toBe(12.5);
    expect(res.porHora).toEqual([{ hora: 13, ordenes: 3, ventas: 150 }]);
    expect(res.porCategoria).toEqual([{ categoria: 'Parrillas', unidades: 5, ingresos: 180 }]);
    expect(res.porCanal).toEqual([{ canal: 'MESA', ordenes: 4, ventas: 200 }]);
    expect(res.gastosPorCategoria).toEqual([{ categoria: 'INSUMOS', monto: 80 }]);
    expect(res.porMesero[0]).toEqual({
      meseroId: 'u-1',
      nombre: 'Ana',
      ordenes: 3,
      ventas: 150,
      ticketPromedio: 50,
      propinas: 15,
    });
    expect(res.porMesero[1]?.nombre).toBe('Sin mesero asignado');
    expect(res.porMesero[1]?.ticketPromedio).toBe(0);
  });

  it('devuelve ceros cuando no hay ordenes ni mermas', async () => {
    const queryRawUnsafe = vi.fn().mockResolvedValue([]);
    const service = new BiService(
      { rls: { $queryRawUnsafe: queryRawUnsafe } } as unknown as PrismaService,
      { get: () => ({ empresaId: 'e1', sucursalId: 's1' }) } as unknown as TenantContextService,
      { get: () => 'fogoneria' } as unknown as ConfigService,
    );

    const res = await service.insights({ desde: '2026-11-01', hasta: '2026-11-07' });
    expect(res.ordenes).toBe(0);
    expect(res.ticketPromedio).toBe(0);
    expect(res.mermasCosto).toBe(0);
    expect(res.sucursalId).toBe('s1');
  });

  it('topDishes incluye costo y margen cuando viene costo', async () => {
    const queryRawUnsafe = vi.fn().mockResolvedValue([
      { plato_id: 'p1', sku: 'LOM', nombre: 'Lomo', unidades: '2', ingresos: '80', costo: '30' },
    ]);
    const service = new BiService(
      { rls: { $queryRawUnsafe: queryRawUnsafe } } as unknown as PrismaService,
      { get: () => ({ empresaId: 'e1', sucursalId: null }) } as unknown as TenantContextService,
      { get: () => 'fogoneria' } as unknown as ConfigService,
    );

    const res = await service.topDishes({ desde: '2026-11-01', hasta: '2026-11-07' });
    expect(res.items[0]).toMatchObject({ ingresos: 80, costo: 30, margen: 50 });
  });

  it('BiController delega insights al servicio', async () => {
    const insights = vi.fn().mockResolvedValue({ ordenes: 0 });
    const controller = new BiController({ insights } as unknown as BiService);
    await controller.insights({ desde: '2026-11-01', hasta: '2026-11-07' });
    expect(insights).toHaveBeenCalledOnce();
  });
});

import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { describe, expect, it, vi } from 'vitest';
import { StaffController } from './staff.controller.js';
import { StaffService } from './staff.service.js';
import { ListEmployeesQueryDto } from './dto/staff.dto.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { TenantContextService } from '../../common/context/tenant-context.service.js';
import type { AuditService } from '../mod_audit/index.js';

describe('StaffService CRUD empleados/roles, tipsByWorker y StaffController', () => {
  function build(tenant = { userId: 'u1', empresaId: 'e1', sucursalId: 's1', rol: 'GERENTE_SUCURSAL' }) {
    const prisma = {
      scoped: {
        empleados: {
          findFirst: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        roles_empresa: {
          findFirst: vi.fn(),
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn(),
          update: vi.fn(),
        },
        pozos_propinas: {
          findMany: vi.fn().mockResolvedValue([]),
        },
        ordenes: {
          findMany: vi.fn().mockResolvedValue([]),
        },
        movimientos_caja: {
          findMany: vi.fn().mockResolvedValue([]),
          aggregate: vi.fn().mockResolvedValue({ _sum: { monto: '0' } }),
        },
        sucursales: { findFirst: vi.fn() },
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const service = new StaffService(
      prisma as unknown as PrismaService,
      { get: () => tenant } as unknown as TenantContextService,
      audit as unknown as AuditService,
    );
    return { prisma, audit, service };
  }

  it('transforma activo en ListEmployeesQueryDto', () => {
    expect(plainToInstance(ListEmployeesQueryDto, { activo: 'true' }).activo).toBe(true);
    expect(plainToInstance(ListEmployeesQueryDto, { activo: 'false' }).activo).toBe(false);
    expect(plainToInstance(ListEmployeesQueryDto, { activo: true }).activo).toBe(true);
  });

  it('crea y actualiza empleados validando existencia de rol y empleado', async () => {
    const { prisma, service } = build();
    prisma.scoped.roles_empresa.findFirst.mockResolvedValueOnce(null);
    await expect(service.createEmployee({ nombre: 'Ana', rolId: 'r1' })).rejects.toBeInstanceOf(
      NotFoundException,
    );

    prisma.scoped.roles_empresa.findFirst.mockResolvedValue({ id: 'r1', nombre: 'Mesero' });
    prisma.scoped.empleados.create.mockResolvedValue({
      id: 'emp1',
      nombre: 'Ana',
      roles_empresa: { id: 'r1', nombre: 'Mesero' },
    });
    const created = await service.createEmployee({ nombre: ' Ana ', rolId: 'r1' });
    expect(created.id).toBe('emp1');

    prisma.scoped.empleados.findFirst.mockResolvedValueOnce(null);
    await expect(service.updateEmployee('emp-x', { nombre: 'B' })).rejects.toBeInstanceOf(
      NotFoundException,
    );

    prisma.scoped.empleados.findFirst.mockResolvedValue({ id: 'emp1', sucursal_id: 's1', nombre: 'Ana' });
    prisma.scoped.roles_empresa.findFirst.mockResolvedValueOnce(null);
    await expect(service.updateEmployee('emp1', { rolId: 'r-bad' })).rejects.toBeInstanceOf(
      NotFoundException,
    );

    prisma.scoped.roles_empresa.findFirst.mockResolvedValueOnce({ id: 'r2' });
    prisma.scoped.empleados.update.mockResolvedValue({
      id: 'emp1',
      nombre: 'Ana M',
      activo: false,
      roles_empresa: { id: 'r2', nombre: 'Cajero' },
    });
    const updated = await service.updateEmployee('emp1', { nombre: 'Ana M', rolId: 'r2', activo: false });
    expect(updated.activo).toBe(false);
  });

  it('lista, crea y actualiza roles manejando duplicados y 404', async () => {
    const { prisma, service } = build();
    await service.listRoles();
    expect(prisma.scoped.roles_empresa.findMany).toHaveBeenCalledOnce();

    prisma.scoped.roles_empresa.create.mockResolvedValueOnce({ id: 'r1', nombre: 'Parrillero' });
    expect((await service.createRole({ nombre: 'Parrillero', descripcion: 'Brasas' })).id).toBe('r1');

    prisma.scoped.roles_empresa.create.mockRejectedValueOnce({ code: 'P2002' });
    await expect(service.createRole({ nombre: 'Parrillero' })).rejects.toBeInstanceOf(ConflictException);
    prisma.scoped.roles_empresa.create.mockRejectedValueOnce(new Error('db fail'));
    await expect(service.createRole({ nombre: 'Parrillero' })).rejects.toThrow('db fail');

    prisma.scoped.roles_empresa.findFirst.mockResolvedValueOnce(null);
    await expect(service.updateRole('r-x', { nombre: 'X' })).rejects.toBeInstanceOf(NotFoundException);

    prisma.scoped.roles_empresa.findFirst.mockResolvedValue({ id: 'r1' });
    prisma.scoped.roles_empresa.update.mockResolvedValueOnce({ id: 'r1', nombre: 'Chef', activo: true });
    expect((await service.updateRole('r1', { nombre: 'Chef', descripcion: '', activo: true })).nombre).toBe('Chef');
    prisma.scoped.roles_empresa.update.mockResolvedValueOnce({ id: 'r1', nombre: 'Chef', activo: true });
    expect((await service.updateRole('r1', {})).nombre).toBe('Chef');

    prisma.scoped.roles_empresa.update.mockRejectedValueOnce({ code: 'P2002' });
    await expect(service.updateRole('r1', { nombre: 'Duplicado' })).rejects.toBeInstanceOf(ConflictException);
    prisma.scoped.roles_empresa.update.mockRejectedValueOnce(new Error('db fail 2'));
    await expect(service.updateRole('r1', { nombre: 'Otro' })).rejects.toThrow('db fail 2');

    // Admin global sin sucursalId (cubre ramas sucursalId null en updateEmployee/createRole/tipsByWorker)
    const adminBuild = build({ userId: 'u1', empresaId: 'e1', sucursalId: null as unknown as string, rol: 'ADMIN_GLOBAL' });
    adminBuild.prisma.scoped.empleados.findFirst.mockResolvedValue({ id: 'emp1', sucursal_id: 's1', nombre: 'Ana' });
    adminBuild.prisma.scoped.empleados.update.mockResolvedValue({ id: 'emp1', nombre: 'Ana', activo: true, roles_empresa: null });
    await adminBuild.service.updateEmployee('emp1', {});
    adminBuild.prisma.scoped.roles_empresa.create.mockResolvedValue({ id: 'r9', nombre: 'Host' });
    await adminBuild.service.createRole({ nombre: 'Host' });
    await adminBuild.service.tipsByWorker({});
  });

  it('calcula tipsByWorker agrupado por mesero y lista pozos por fecha', async () => {
    const { prisma, service } = build();
    prisma.scoped.movimientos_caja.findMany.mockResolvedValue([
      { monto: '10.00', ordenes: { mesero_id: 'u1', usuarios: { nombre: 'Ana' } } },
      { monto: '5.50', ordenes: { mesero_id: 'u1', usuarios: { nombre: 'Ana' } } },
      { monto: '4.00', ordenes: null },
      { monto: '0', ordenes: { mesero_id: 'u2', usuarios: { nombre: 'Luis' } } },
    ]);

    const res = await service.tipsByWorker({ fecha: '2026-11-28' });
    expect(res.total).toBe(19.5);
    expect(res.items[0]).toEqual({ meseroId: 'u1', nombre: 'Ana', monto: 15.5, ordenes: 2 });
    expect(res.items[1]?.nombre).toBe('Sin trabajador asignado');

    await service.listPools({ fecha: '2026-11-28' });
    expect(prisma.scoped.pozos_propinas.findMany).toHaveBeenCalledOnce();
  });

  it('StaffController delega nuevos endpoints al servicio', async () => {
    const mock = {
      createEmployee: vi.fn(),
      updateEmployee: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      updateRole: vi.fn(),
      tipsByWorker: vi.fn(),
    };
    const controller = new StaffController(mock as unknown as StaffService);
    await controller.createEmployee({ nombre: 'Ana', rolId: 'r1' });
    await controller.updateEmployee('e1', { activo: false });
    await controller.listRoles();
    await controller.createRole({ nombre: 'Barman' });
    await controller.updateRole('r1', { nombre: 'Barman' });
    await controller.tipsByWorker({});
    expect(mock.createEmployee).toHaveBeenCalledOnce();
    expect(mock.updateEmployee).toHaveBeenCalledOnce();
    expect(mock.listRoles).toHaveBeenCalledOnce();
    expect(mock.createRole).toHaveBeenCalledOnce();
    expect(mock.updateRole).toHaveBeenCalledOnce();
    expect(mock.tipsByWorker).toHaveBeenCalledOnce();
  });
});

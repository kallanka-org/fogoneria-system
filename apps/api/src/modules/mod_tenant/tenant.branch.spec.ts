import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it, vi } from 'vitest';
import { TenantController } from './tenant.controller.js';
import { TenantService } from './tenant.service.js';
import { CreateBranchDto } from './dto/branch.dto.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { TenantContextService } from '../../common/context/tenant-context.service.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.js';

const adminUser: AuthenticatedUser = {
  sub: 'u1',
  empresaId: 'e1',
  sucursalId: null,
  rol: 'ADMIN_GLOBAL',
  email: 'a@b.pe',
  nombre: 'Admin',
};

const emptyTenantCtx = { get: () => undefined } as unknown as TenantContextService;

describe('TenantService.createBranch & CreateBranchDto', () => {
  it('valida CreateBranchDto correctamente', async () => {
    const valid = plainToInstance(CreateBranchDto, {
      nombre: 'Sucursal Barranco',
      nombreCorto: 'Barranco',
      direccion: 'Av. Grau 123',
      telefono: '999888777',
      aforo: 60,
    });
    expect(await validate(valid)).toHaveLength(0);
    expect(valid.aforo).toBe(60);

    const invalid = plainToInstance(CreateBranchDto, { nombre: 'A' });
    expect((await validate(invalid)).length).toBeGreaterThan(0);
  });

  it('crea una sucursal si esta debajo del limite del plan', async () => {
    const prisma = {
      scoped: {
        empresas: { findFirst: vi.fn().mockResolvedValue({ id: 'e1', limite_sucursales: 3 }) },
        sucursales: {
          count: vi.fn().mockResolvedValue(1),
          create: vi.fn().mockResolvedValue({ id: 's2', nombre: 'Barranco' }),
        },
      },
    };
    const service = new TenantService(prisma as unknown as PrismaService, emptyTenantCtx);
    const created = await service.createBranch(adminUser, { nombre: ' Barranco ' });
    expect(created).toEqual({ id: 's2', nombre: 'Barranco' });
    expect(prisma.scoped.sucursales.create).toHaveBeenCalledOnce();
  });

  it('rechaza si el usuario no tiene empresa, si no existe empresa o si excede el limite', async () => {
    const prisma = {
      scoped: {
        empresas: { findFirst: vi.fn().mockResolvedValue(null) },
        sucursales: { count: vi.fn().mockResolvedValue(2) },
      },
    };
    const service = new TenantService(prisma as unknown as PrismaService, emptyTenantCtx);

    await expect(
      service.createBranch({ ...adminUser, empresaId: null }, { nombre: 'Surco' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(service.createBranch(adminUser, { nombre: 'Surco' })).rejects.toBeInstanceOf(
      NotFoundException,
    );

    prisma.scoped.empresas.findFirst.mockResolvedValue({ id: 'e1', limite_sucursales: 2 });
    await expect(service.createBranch(adminUser, { nombre: 'Surco' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('TenantController delega createBranch al servicio', async () => {
    const createBranch = vi.fn().mockResolvedValue({ id: 's2' });
    const controller = new TenantController({ createBranch } as unknown as TenantService);
    await controller.createBranch(adminUser, { nombre: 'Barranco' });
    expect(createBranch).toHaveBeenCalledWith(adminUser, { nombre: 'Barranco' });
  });
});

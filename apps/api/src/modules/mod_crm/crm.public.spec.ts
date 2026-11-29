import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CrmController } from './crm.controller.js';
import { CrmService } from './crm.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { TenantContextService } from '../../common/context/tenant-context.service.js';
import type { AuditService } from '../mod_audit/index.js';

describe('CrmService club publico & CrmController', () => {
  function build(rawOverrides: Record<string, unknown> = {}) {
    const prisma = {
      raw: {
        empresas: { findFirst: vi.fn() },
        clientes: { findFirst: vi.fn(), create: vi.fn() },
        config_lealtad: { findUnique: vi.fn().mockResolvedValue(null) },
        ...rawOverrides,
      },
      scoped: {
        config_lealtad: { findUnique: vi.fn().mockResolvedValue(null) },
      },
    };
    const service = new CrmService(
      prisma as unknown as PrismaService,
      { get: () => ({ empresaId: 'e1', userId: 'u1', sucursalId: 's1' }) } as unknown as TenantContextService,
      { record: vi.fn() } as unknown as AuditService,
    );
    return { prisma, service };
  }

  it('getPublicClub retorna info publica del club y 404 si no existe empresa', async () => {
    const { prisma, service } = build();
    prisma.raw.empresas.findFirst.mockResolvedValueOnce(null);
    await expect(service.getPublicClub('e-x')).rejects.toBeInstanceOf(NotFoundException);

    prisma.raw.empresas.findFirst.mockResolvedValueOnce({
      id: 'e1',
      nombre_comercial: 'La Fogoneria',
      nombre_legal: 'La Fogoneria SAC',
    });
    const club = await service.getPublicClub('e1');
    expect(club.empresaId).toBe('e1');
    expect(club.nombre).toBe('La Fogoneria');
  });

  it('joinPublicClub registra nuevo comensal, es idempotente si ya existe y da 404 si no hay empresa', async () => {
    const { prisma, service } = build();
    prisma.raw.empresas.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.joinPublicClub('e-x', { nombre: 'Ana', telefono: '999111222' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.raw.empresas.findFirst.mockResolvedValue({ id: 'e1' });
    prisma.raw.clientes.findFirst.mockResolvedValueOnce({ id: 'c1', nombre: 'Ana' });
    const existing = await service.joinPublicClub('e1', { nombre: 'Ana', telefono: '999111222' });
    expect(existing.alreadyRegistered).toBe(true);

    prisma.raw.clientes.findFirst.mockResolvedValueOnce(null);
    prisma.raw.clientes.create.mockResolvedValueOnce({ id: 'c2', nombre: 'Luis' });
    const created = await service.joinPublicClub('e1', { nombre: 'Luis', telefono: '999333444' });
    expect(created.alreadyRegistered).toBe(false);
    expect(created.cliente.id).toBe('c2');
  });

  it('CrmController delega endpoints publicos del club', async () => {
    const getPublicClub = vi.fn().mockResolvedValue({ empresaId: 'e1' });
    const joinPublicClub = vi.fn().mockResolvedValue({ alreadyRegistered: false });
    const controller = new CrmController({ getPublicClub, joinPublicClub } as unknown as CrmService);
    await controller.publicClub('e1');
    await controller.joinPublicClub('e1', { nombre: 'Ana', telefono: '999' });
    expect(getPublicClub).toHaveBeenCalledWith('e1');
    expect(joinPublicClub).toHaveBeenCalledWith('e1', { nombre: 'Ana', telefono: '999' });
  });
});

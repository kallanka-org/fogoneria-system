import { BadRequestException, NotFoundException } from '@nestjs/common';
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
    const audit = { record: vi.fn() };
    const service = new CrmService(
      prisma as unknown as PrismaService,
      { get: () => ({ empresaId: 'e1', userId: 'u1', sucursalId: 's1' }) } as unknown as TenantContextService,
      audit as unknown as AuditService,
    );
    return { prisma, service, audit };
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

  it('joinPublicClub es idempotente, no devuelve PII y audita el consentimiento', async () => {
    const { prisma, service, audit } = build();
    await expect(
      service.joinPublicClub('e1', {
        nombre: 'Ana',
        telefono: '999111222',
        aceptaPrivacidad: false,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.raw.empresas.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.joinPublicClub('e-x', {
        nombre: 'Ana',
        telefono: '999111222',
        aceptaPrivacidad: true,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.raw.empresas.findFirst.mockResolvedValue({ id: 'e1' });
    prisma.raw.clientes.findFirst.mockResolvedValueOnce({ id: 'c1' });
    const existing = await service.joinPublicClub('e1', {
      nombre: 'Ana',
      telefono: '999111222',
      aceptaPrivacidad: true,
    });
    expect(existing).toEqual({ registrado: true });
    expect(audit.record).toHaveBeenLastCalledWith(
      expect.objectContaining({
        accion: 'cliente.afiliacion_publica',
        entidadId: 'c1',
        detalle: { yaExistia: true, aceptaPrivacidad: true },
      }),
    );
    expect(JSON.stringify(audit.record.mock.calls.at(-1))).not.toContain('999111222');

    prisma.raw.clientes.findFirst.mockResolvedValueOnce(null);
    prisma.raw.clientes.create.mockResolvedValueOnce({ id: 'c2' });
    const created = await service.joinPublicClub('e1', {
      nombre: 'Luis',
      telefono: '999333444',
      aceptaPrivacidad: true,
    });
    expect(created).toEqual({ registrado: true });
    expect(audit.record).toHaveBeenLastCalledWith(
      expect.objectContaining({
        accion: 'cliente.afiliacion_publica',
        entidadId: 'c2',
        detalle: { yaExistia: false, aceptaPrivacidad: true },
      }),
    );
    expect(JSON.stringify(audit.record.mock.calls.at(-1))).not.toContain('999333444');
  });

  it('CrmController delega endpoints publicos del club', async () => {
    const getPublicClub = vi.fn().mockResolvedValue({ empresaId: 'e1' });
    const joinPublicClub = vi.fn().mockResolvedValue({ registrado: true });
    const controller = new CrmController({ getPublicClub, joinPublicClub } as unknown as CrmService);
    await controller.publicClub('e1');
    await controller.joinPublicClub('e1', {
      nombre: 'Ana',
      telefono: '999',
      aceptaPrivacidad: true,
    });
    expect(getPublicClub).toHaveBeenCalledWith('e1');
    expect(joinPublicClub).toHaveBeenCalledWith('e1', {
      nombre: 'Ana',
      telefono: '999',
      aceptaPrivacidad: true,
    });
  });
});

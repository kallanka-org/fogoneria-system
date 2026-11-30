import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantContextService } from '../../common/context/tenant-context.service.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.js';
import type { CreateBranchDto } from './dto/branch.dto.js';

@Injectable()
export class TenantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  context(user: AuthenticatedUser) {
    const context = this.tenantContext.get();
    return {
      userId: user.sub,
      email: user.email,
      rol: user.rol,
      empresaId: user.empresaId,
      sucursalId: user.sucursalId,
      bypassTenantFilter: context?.bypass ?? user.rol === 'SUPERADMIN',
    };
  }

  async currentTenant(user: AuthenticatedUser) {
    if (!user.empresaId) {
      throw new NotFoundException('El usuario no pertenece a una empresa');
    }
    const empresa = await this.prisma.scoped.empresas.findFirst({
      where: { id: user.empresaId, deleted_at: null },
      select: {
        id: true,
        nombre_legal: true,
        nombre_comercial: true,
        ruc: true,
        estado: true,
        plan_actual: true,
        limite_sucursales: true,
        modulos_habilitados: true,
        trial_fin: true,
        mrr_monto: true,
        created_at: true,
      },
    });
    if (!empresa) throw new NotFoundException('Empresa no encontrada');

    const [sucursales, usuarios] = await Promise.all([
      this.prisma.scoped.sucursales.count({
        where: { empresa_id: empresa.id, deleted_at: null },
      }),
      this.prisma.scoped.usuarios.count({
        where: { empresa_id: empresa.id, deleted_at: null },
      }),
    ]);

    return { ...empresa, totalSucursales: sucursales, totalUsuarios: usuarios };
  }

  listBranches() {
    return this.prisma.scoped.sucursales.findMany({
      where: { deleted_at: null },
      orderBy: { nombre: 'asc' },
      select: {
        id: true,
        nombre: true,
        nombre_corto: true,
        direccion: true,
        telefono: true,
        aforo: true,
        es_matriz: true,
        estado: true,
      },
    });
  }

  /** Crea una sucursal validando `limite_sucursales` del plan contratado. */
  async createBranch(user: AuthenticatedUser, dto: CreateBranchDto) {
    if (!user.empresaId) {
      throw new NotFoundException('El usuario no pertenece a una empresa');
    }
    const empresa = await this.prisma.scoped.empresas.findFirst({
      where: { id: user.empresaId, deleted_at: null },
      select: { id: true, limite_sucursales: true },
    });
    if (!empresa) throw new NotFoundException('Empresa no encontrada');

    const activas = await this.prisma.scoped.sucursales.count({
      where: { empresa_id: empresa.id, deleted_at: null },
    });
    if (activas >= empresa.limite_sucursales) {
      throw new ConflictException(
        `Alcanzaste el límite de ${empresa.limite_sucursales} sucursal(es) de tu plan actual.`,
      );
    }

    return this.prisma.scoped.sucursales.create({
      data: {
        empresa_id: empresa.id,
        nombre: dto.nombre.trim(),
        nombre_corto: dto.nombreCorto?.trim() ?? dto.nombre.trim().slice(0, 20),
        direccion: dto.direccion?.trim() ?? null,
        telefono: dto.telefono?.trim() ?? null,
        aforo: dto.aforo ?? 40,
        es_matriz: false,
        estado: 'ABIERTA',
      },
      select: {
        id: true,
        nombre: true,
        nombre_corto: true,
        direccion: true,
        telefono: true,
        aforo: true,
        es_matriz: true,
        estado: true,
      },
    });
  }
}

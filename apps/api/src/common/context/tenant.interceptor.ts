import { defer, from, lastValueFrom, type Observable } from 'rxjs';
import {
  ForbiddenException,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { TenantContextService } from './tenant-context.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../types/authenticated-user.js';

const BLOCKED_TENANT_STATES = new Set(['SUSPENDED', 'EXPIRED', 'LEAD', 'NO_CALIFICADO']);

/**
 * Publica el tenant del JWT en AsyncLocalStorage para todo el request.
 * En requests autenticados abre además la transacción RLS y fija `app.*`
 * antes de ejecutar el handler; las queries de `prisma.scoped` se enrutan a
 * esa transacción.
 */
@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly prisma: PrismaService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;

    const tenant = user
      ? {
          userId: user.sub,
          empresaId: user.empresaId,
          sucursalId: user.sucursalId,
          rol: user.rol,
          bypass: user.rol === 'SUPERADMIN',
        }
      : {};

    if (!user) {
      return defer(() => this.tenantContext.run(tenant, () => next.handle()));
    }

    return defer(() =>
      from(
        this.prisma.runWithTenant(tenant, async () => {
          if (
            !tenant.bypass &&
            tenant.empresaId &&
            typeof this.prisma.raw?.empresas?.findFirst === 'function'
          ) {
            const empresa = await this.prisma.raw.empresas.findFirst({
              where: { id: tenant.empresaId, deleted_at: null },
              select: { estado: true },
            });
            if (!empresa) {
              throw new ForbiddenException('La empresa de tu sesión no está disponible.');
            }
            if (BLOCKED_TENANT_STATES.has(empresa.estado)) {
              throw new ForbiddenException(
                'La cuenta de tu empresa está suspendida o expirada.',
              );
            }
          }
          return lastValueFrom(next.handle());
        }),
      ),
    );
  }
}

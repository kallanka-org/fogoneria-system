import { vi } from 'vitest';

/** Prisma sin conexión real: suficiente para arrancar la app en e2e. */
export function createPrismaMock(): Record<string, unknown> {
  return {
    raw: {
      usuarios: {
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      empresas: {
        // El interceptor de tenant valida el estado de la empresa en cada
        // request autenticado; el mock arranca con una empresa activa.
        findFirst: vi.fn().mockResolvedValue({ estado: 'ACTIVE' }),
        findMany: vi.fn(),
        count: vi.fn(),
        aggregate: vi.fn(),
      },
      $transaction: vi.fn(),
    },
    scoped: {},
    runWithTenant: vi.fn((_context: unknown, callback: () => Promise<unknown>) => callback()),
    $disconnect: vi.fn(),
  };
}

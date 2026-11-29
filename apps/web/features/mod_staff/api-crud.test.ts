import { describe, expect, it, vi } from 'vitest';

const cliente = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@fogoneria/sdk', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createClient: () => cliente,
}));

import { rrhhApi } from './api';

describe('rrhhApi CRUD y propinas extendidas', () => {
  it('createEmpleado, updateEmpleado, listRoles, createRole, updateRole, listPropinasPorTrabajador y getPozo', async () => {
    const rawEmp = {
      id: 'e1',
      nombre: 'Ana',
      sucursal_id: 's1',
      activo: true,
      rol_id: 'r1',
      en_turno: true,
      roles_empresa: { id: 'r1', nombre: 'Mesero' },
    };
    cliente.post.mockResolvedValueOnce(rawEmp);
    const created = await rrhhApi.createEmpleado({ nombre: 'Ana', rolId: 'r1', sucursalId: 's1' });
    expect(created).toMatchObject({ id: 'e1', rolId: 'r1', enTurno: true });

    cliente.patch.mockResolvedValueOnce({ ...rawEmp, activo: false });
    const updated = await rrhhApi.updateEmpleado('e1', { activo: false });
    expect(updated.activo).toBe(false);

    const rawRol = { id: 'r1', nombre: 'Mesero', descripcion: 'Salón', activo: true, _count: { empleados: 3 } };
    cliente.get.mockResolvedValueOnce([rawRol]);
    const roles = await rrhhApi.listRoles();
    expect(roles[0]).toMatchObject({ id: 'r1', empleadosCount: 3 });

    cliente.post.mockResolvedValueOnce(rawRol);
    await rrhhApi.createRole({ nombre: 'Mesero', descripcion: 'Salón' });

    cliente.patch.mockResolvedValueOnce(rawRol);
    await rrhhApi.updateRole('r1', { nombre: 'Mesero', activo: true });

    cliente.get.mockResolvedValueOnce({ fecha: '2026-11-28', total: 42, items: [] });
    const byWorker = await rrhhApi.listPropinasPorTrabajador({ sucursalId: 's1', fecha: '2026-11-28' });
    expect(byWorker.total).toBe(42);

    cliente.get.mockResolvedValueOnce({
      id: 'pz1',
      fecha: '2026-11-28',
      total: '42',
      nro_beneficiarios: 2,
      estado: 'CALCULADO',
      repartos_propinas: [
        { empleado_id: 'e1', monto: '21', presente: true, empleados: { id: 'e1', nombre: 'Ana' } },
      ],
    });
    const detail = await rrhhApi.getPozo('pz1');
    expect(detail.repartos[0]).toEqual({ empleadoId: 'e1', empleado: 'Ana', monto: 21, presente: true });
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listRoles: vi.fn(),
  createRole: vi.fn(),
  updateRole: vi.fn(),
}));

const notify = vi.hoisted(() => vi.fn());

vi.mock('./api', () => ({ rrhhApi: api }));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ hasSession: true, currentUser: { role: 'admin', empresaId: 'e1' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));
vi.mock('@/features/mod_staff/provider', () => ({
  useStaff: () => ({ roles: [], setRoles: vi.fn() }),
}));

import { RolesView } from './RolesView';

describe('RolesView (modo real API)', () => {
  beforeEach(() => {
    notify.mockReset();
    api.listRoles.mockResolvedValue([
      { id: 'r1', nombre: 'Mesero', descripcion: 'Salón', activo: true, empleadosCount: 2 },
      { id: 'r2', nombre: 'Anfitrión', descripcion: 'Puerta', activo: true, empleadosCount: 0 },
    ]);
    api.createRole.mockResolvedValue({ id: 'r3', nombre: 'Barman', descripcion: 'Barra', activo: true, empleadosCount: 0 });
    api.updateRole.mockResolvedValue({ id: 'r1', nombre: 'Mesero', descripcion: 'Actualizado', activo: true, empleadosCount: 2 });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('lista roles reales, crea uno nuevo, edita y desactiva un rol sin equipo', async () => {
    render(<RolesView />);
    await waitFor(() => expect(screen.getByText('Anfitrión')).toBeTruthy());

    // Crear rol
    fireEvent.click(screen.getByRole('button', { name: '+ Nuevo rol' }));
    fireEvent.change(screen.getByPlaceholderText(/Anfitrión/i), { target: { value: 'Barman' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.createRole).toHaveBeenCalledOnce());

    // Editar rol
    const editBtns = screen.getAllByRole('button', { name: 'Editar' });
    fireEvent.click(editBtns[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.updateRole).toHaveBeenCalledOnce());

    // Eliminar/desactivar rol sin equipo
    const delBtns = screen.getAllByRole('button', { name: 'Eliminar' });
    fireEvent.click(delBtns[1]!);
    const confirmBtns = screen.getAllByRole('button', { name: 'Eliminar' });
    fireEvent.click(confirmBtns[confirmBtns.length - 1]!);
    await waitFor(() =>
      expect(api.updateRole).toHaveBeenCalledWith('r2', { activo: false }),
    );
  });
});

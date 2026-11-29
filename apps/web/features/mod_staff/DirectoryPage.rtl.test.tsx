// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listEmpleados: vi.fn(),
  listRoles: vi.fn(),
  createEmpleado: vi.fn(),
  updateEmpleado: vi.fn(),
}));

const estado = vi.hoisted(() => ({
  hasSession: true,
  currentUser: { role: 'admin' as const },
  activeBranchId: '11111111-1111-4111-8111-111111111111',
  branches: [
    { id: 'all', name: 'Todas las sucursales' },
    { id: '11111111-1111-4111-8111-111111111111', name: 'Surco' },
  ],
  notify: vi.fn(),
}));

vi.mock('./api', () => ({ rrhhApi: api }));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ hasSession: estado.hasSession, currentUser: estado.currentUser }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify: estado.notify }),
}));
vi.mock('@/components/dashboard/hooks/use-branch-scope', () => ({
  useBranchScope: () => ({ activeBranchId: estado.activeBranchId, branches: estado.branches }),
}));

import { DirectoryPage } from './DirectoryPage';

describe('DirectoryPage', () => {
  beforeEach(() => {
    estado.hasSession = true;
    estado.notify.mockReset();
    api.listEmpleados.mockResolvedValue([
      {
        id: 'e1',
        nombre: 'Ana Beltrán',
        sucursalId: '11111111-1111-4111-8111-111111111111',
        activo: true,
        rol: 'Mesero',
        rolId: 'r1',
        enTurno: true,
      },
    ]);
    api.listRoles.mockResolvedValue([
      { id: 'r1', nombre: 'Mesero', descripcion: 'Salón', activo: true, empleadosCount: 1 },
    ]);
    api.createEmpleado.mockResolvedValue({ id: 'e2' });
    api.updateEmpleado.mockResolvedValue({ id: 'e1' });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('lista colaboradores, filtra, crea y edita en modo real', async () => {
    render(<DirectoryPage />);
    await waitFor(() => expect(screen.getByText('Ana Beltrán')).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText(/Buscar por nombre/i), { target: { value: 'Ana' } });
    expect(screen.getByText('Ana Beltrán')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Inactivos' }));
    await waitFor(() =>
      expect(api.listEmpleados).toHaveBeenCalledWith(expect.objectContaining({ activo: false })),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Activos' }));

    fireEvent.click(screen.getByRole('button', { name: '+ Nuevo colaborador' }));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Luis Paz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.createEmpleado).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana M.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(api.updateEmpleado).toHaveBeenCalledOnce());
  });

  it('muestra el modo demo sin sesión', () => {
    estado.hasSession = false;
    render(<DirectoryPage />);
    expect(screen.queryByRole('button', { name: '+ Nuevo colaborador' })).toBeNull();
  });
});

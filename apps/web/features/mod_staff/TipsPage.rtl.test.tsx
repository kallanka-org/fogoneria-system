// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listPropinasPorTrabajador: vi.fn(),
  listPozos: vi.fn(),
  calcularPozo: vi.fn(),
  confirmarPozo: vi.fn(),
  getPozo: vi.fn(),
}));

const estado = vi.hoisted(() => ({
  hasSession: true,
  currentUser: { role: 'admin' as const },
  notify: vi.fn(),
}));

vi.mock('./api', () => ({ rrhhApi: api }));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ hasSession: estado.hasSession, currentUser: estado.currentUser }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify: estado.notify }),
}));
vi.mock('@/components/dashboard/hooks/use-active-branch', () => ({
  useActiveBranchId: () => '11111111-1111-4111-8111-111111111111',
}));

import { TipsPage } from './TipsPage';

describe('TipsPage', () => {
  beforeEach(() => {
    estado.hasSession = true;
    estado.notify.mockReset();
    api.listPropinasPorTrabajador.mockResolvedValue({
      fecha: '2026-11-28',
      total: 25,
      items: [{ meseroId: 'u1', nombre: 'Ana Beltrán', monto: 25, ordenes: 2 }],
    });
    api.listPozos.mockResolvedValue([
      { id: 'pz1', fecha: '2026-11-28', total: 25, beneficiarios: 2, estado: 'CALCULADO' },
    ]);
    api.calcularPozo.mockResolvedValue({
      id: 'pz1',
      fecha: '2026-11-28',
      total: 25,
      beneficiarios: 2,
      estado: 'CALCULADO',
    });
    api.confirmarPozo.mockResolvedValue({
      id: 'pz1',
      fecha: '2026-11-28',
      total: 25,
      beneficiarios: 2,
      estado: 'REPARTIDO',
    });
    api.getPozo.mockResolvedValue({
      id: 'pz1',
      fecha: '2026-11-28',
      total: 25,
      beneficiarios: 2,
      estado: 'CALCULADO',
      repartos: [{ empleadoId: 'e1', empleado: 'Ana Beltrán', monto: 12.5, presente: true }],
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('muestra propinas por trabajador, calcula pozo, abre detalle y confirma reparto', async () => {
    render(<TipsPage />);
    await waitFor(() => expect(screen.getByText('Ana Beltrán')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Calcular pozo del día' }));
    await waitFor(() => expect(api.calcularPozo).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle' }));
    await waitFor(() => expect(screen.getByText('Reparto del 2026-11-28')).toBeTruthy());
    fireEvent.click(screen.getByLabelText('Cerrar'));

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar reparto' }));
    await waitFor(() => expect(api.confirmarPozo).toHaveBeenCalledWith('pz1'));
  });

  it('muestra el modo demo sin sesión', () => {
    estado.hasSession = false;
    render(<TipsPage />);
    expect(screen.queryByRole('button', { name: 'Calcular pozo del día' })).toBeNull();
  });

  it('maneja errores de carga y estados vacíos de propinas y pozos', async () => {
    api.listPropinasPorTrabajador.mockRejectedValueOnce(new Error('Fallo red'));
    render(<TipsPage />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Fallo red'));

    cleanup();
    api.listPropinasPorTrabajador.mockResolvedValueOnce({ fecha: '2026-11-28', total: 0, items: [] });
    api.listPozos.mockResolvedValueOnce([]);
    render(<TipsPage />);
    await waitFor(() =>
      expect(screen.getByText(/No se registraron propinas cobradas/i)).toBeTruthy(),
    );
    expect(screen.getByText(/Aún no hay pozos de propinas calculados/i)).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listar: vi.fn(),
  crear: vi.fn(),
  pagar: vi.fn(),
}));
const notify = vi.hoisted(() => vi.fn());

vi.mock('./api', () => ({ gastosApi: api }));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ currentUser: { role: 'admin', empresaId: 'e1' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));
vi.mock('@/components/dashboard/hooks/use-branch-scope', () => ({
  useBranchScope: () => ({
    activeBranch: { id: '11111111-1111-4111-8111-111111111111', name: 'Surco' },
    isGeneral: false,
  }),
}));
vi.mock('@/features/mod_expenses/provider', () => ({
  useExpenses: () => ({ expenses: [], setExpenses: vi.fn() }),
}));

import { GastosPage } from './GastosPage';

describe('GastosPage (modo real API)', () => {
  beforeEach(() => {
    notify.mockReset();
    api.listar.mockResolvedValue({
      items: [
        {
          id: 'g1',
          categoria: 'INSUMOS',
          concepto: 'Carbón de algarrobo',
          proveedor: 'Brasa SAC',
          monto: 180,
          createdAt: '2026-11-28T12:00:00.000Z',
          estadoPago: 'PENDIENTE',
        },
        {
          id: 'g2',
          categoria: 'SERVICIOS',
          concepto: 'Luz local',
          proveedor: null,
          monto: 250,
          createdAt: '2026-11-27T12:00:00.000Z',
          estadoPago: 'PAGADO',
        },
      ],
    });
    api.crear.mockResolvedValue({ id: 'g3' });
    api.pagar.mockResolvedValue({ id: 'g1', estadoPago: 'PAGADO' });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('lista gastos de API y registra un nuevo gasto', async () => {
    render(<GastosPage />);
    await waitFor(() => expect(screen.getByText(/Carbón de algarrobo/)).toBeTruthy());

    // Abrir modal nuevo gasto
    fireEvent.click(screen.getByRole('button', { name: /\+ Registrar gasto/i }));
    const inputs = screen.getAllByRole('textbox');
    if (inputs[0]) fireEvent.change(inputs[0], { target: { value: 'Hielo' } });
    const num = screen.queryByRole('spinbutton');
    if (num) fireEvent.change(num, { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar gasto' }));
    await waitFor(() => expect(api.crear).toHaveBeenCalledOnce());
  });

  it('paga un gasto pendiente en efectivo y recarga la lista', async () => {
    render(<GastosPage />);
    await waitFor(() => expect(screen.getByText(/Carbón de algarrobo/)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Pagar' }));
    fireEvent.click(screen.getByRole('button', { name: /^Pagar S\// }));

    await waitFor(() => expect(api.pagar).toHaveBeenCalledWith('g1', { metodo: 'EFECTIVO' }));
    expect(api.listar).toHaveBeenCalledTimes(2);
    expect(notify).toHaveBeenCalledWith('Gasto pagado', expect.stringContaining('Carbón de algarrobo'));
  });

  it('muestra alerta cuando falla la carga de gastos', async () => {
    api.listar.mockRejectedValueOnce(new Error('Error de red'));
    render(<GastosPage />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Error de red'));
  });
});

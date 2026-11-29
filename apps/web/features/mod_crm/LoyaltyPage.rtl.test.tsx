// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  config: vi.fn(),
  actualizarConfig: vi.fn(),
}));
const notify = vi.hoisted(() => vi.fn());

vi.mock('./api', () => ({ crmApi: api }));
vi.mock('@/components/dashboard/providers/session', () => ({
  useSession: () => ({ currentUser: { role: 'admin', empresaId: 'e1' } }),
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));
vi.mock('@/components/dashboard/hooks/use-loyalty-data', () => ({
  useLoyaltyData: () => ({
    customers: [{ id: 'c1', points: 120 }, { id: 'c2', points: 80 }],
    coupons: [{ id: 'cp1', used: 3 }],
  }),
}));

import { LoyaltyPage } from './LoyaltyPage';

describe('LoyaltyPage (modo real API)', () => {
  beforeEach(() => {
    notify.mockReset();
    api.config.mockResolvedValue({
      puntosPorMoneda: 2,
      caducidadMeses: 6,
      umbralFrecuente: 4,
      umbralVip: 12,
    });
    api.actualizarConfig.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('carga configuración de fidelización, edita campos y guarda vía API', async () => {
    render(<LoyaltyPage />);
    await waitFor(() => expect(api.config).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByText('12 visitas')).toBeTruthy());

    const inputs = screen.getAllByRole('spinbutton');
    fireEvent.change(inputs[0]!, { target: { value: '3' } });
    fireEvent.change(inputs[1]!, { target: { value: '18' } });
    fireEvent.change(inputs[2]!, { target: { value: '5' } });
    fireEvent.change(inputs[3]!, { target: { value: '20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Guardar regla' }));
    await waitFor(() =>
      expect(api.actualizarConfig).toHaveBeenCalledWith({
        puntosPorMoneda: 3,
        caducidadMeses: 18,
        umbralFrecuente: 5,
        umbralVip: 20,
      }),
    );
    expect(notify).toHaveBeenCalledWith('Regla de lealtad guardada', expect.any(String));
  });

  it('notifica error cuando falla actualizarConfig', async () => {
    api.actualizarConfig.mockRejectedValueOnce(new Error('Fallo de servidor'));
    render(<LoyaltyPage />);
    await waitFor(() => expect(api.config).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole('button', { name: 'Guardar regla' }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('No se pudo guardar la regla', 'Fallo de servidor'));
  });
});

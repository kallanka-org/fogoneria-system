// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const notify = vi.hoisted(() => vi.fn());
vi.mock('qrcode', () => ({
  default: {
    toCanvas: vi.fn().mockResolvedValue(undefined),
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,abc'),
  },
}));
vi.mock('@/components/dashboard/providers/notifications', () => ({
  useNotifications: () => ({ notify }),
}));

import { ClubQrModal } from './ClubQrModal';

describe('ClubQrModal', () => {
  beforeEach(() => {
    notify.mockReset();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renderiza el modal QR sin mostrar la URL, usa la sucursal activa y permite copiar/descargar', async () => {
    const onClose = vi.fn();
    const empresaId = '11111111-1111-4111-8111-111111111111';
    render(
      <ClubQrModal
        empresaId={empresaId}
        restaurantName="La Fogonería"
        branches={[
          { id: 'b1', name: 'Miraflores · Matriz' },
          { id: 'b2', name: 'Surco · El Polo' },
        ]}
        activeBranchId="b1"
        isGeneral={false}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('QR de afiliación para mesas')).toBeTruthy();
    expect(screen.getByText('Miraflores · Matriz')).toBeTruthy();
    expect(screen.queryByText(new RegExp(`/club/${empresaId}`))).toBeNull();
    expect(screen.queryByLabelText(/Sucursal para el QR/i)).toBeNull();

    const copyBtn = screen.getByRole('button', { name: /copiar/i });
    fireEvent.click(copyBtn);
    await waitFor(() => expect(notify).toHaveBeenCalled());

    const fakeCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: '',
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      drawImage: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,abc');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: /Descargar imagen/i }));
    await waitFor(() => expect(fakeCtx.fillRect).toHaveBeenCalled());
    expect(fakeCtx.fillText).toHaveBeenCalledWith('Miraflores · Matriz', 400, 162);
  });

  it('permite elegir sucursal cuando está en Todas las sucursales', () => {
    render(
      <ClubQrModal
        empresaId="11111111-1111-4111-8111-111111111111"
        restaurantName="La Fogonería"
        branches={[
          { id: 'b1', name: 'Miraflores · Matriz' },
          { id: 'b2', name: 'Surco · El Polo' },
        ]}
        isGeneral
        onClose={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(/Sucursal para el QR/i) as HTMLSelectElement;
    expect(select.value).toBe('b1');
    fireEvent.change(select, { target: { value: 'b2' } });
    expect(select.value).toBe('b2');
    expect(screen.getAllByText('Surco · El Polo').length).toBeGreaterThanOrEqual(2);
  });

  it('usa restaurantName como fallback cuando no recibe sucursales', () => {
    render(
      <ClubQrModal
        empresaId="11111111-1111-4111-8111-111111111111"
        restaurantName="La Fogonería"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('La Fogonería')).toBeTruthy();
    expect(screen.queryByLabelText(/Sucursal para el QR/i)).toBeNull();
  });
});

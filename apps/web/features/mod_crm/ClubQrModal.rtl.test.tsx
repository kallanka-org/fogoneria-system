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

  it('renderiza el modal QR y permite copiar el enlace del club', async () => {
    const onClose = vi.fn();
    render(
      <ClubQrModal
        empresaId="11111111-1111-4111-8111-111111111111"
        restaurantName="La Fogonería"
        onClose={onClose}
      />,
    );

    expect(screen.getByText('QR de afiliación para mesas')).toBeTruthy();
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
  });
});

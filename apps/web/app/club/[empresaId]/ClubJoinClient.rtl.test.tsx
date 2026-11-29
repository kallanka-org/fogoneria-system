// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClubJoinClient } from './ClubJoinClient';

describe('ClubJoinClient', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('carga info del club, valida campos vacíos y registra un comensal nuevo', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          empresaId: 'e1',
          nombre: 'La Fogonería',
          puntosPorMoneda: 1,
          umbralFrecuente: 3,
          umbralVip: 10,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ registrado: true }),
      });

    render(<ClubJoinClient empresaId="e1" />);
    await waitFor(() => expect(screen.getByText('La Fogonería')).toBeTruthy());

    const submitBtn = screen.getByRole('button', { name: /unirme|afiliarme|registrar/i });
    expect(submitBtn.hasAttribute('disabled')).toBe(true);

    // Sin consentimiento no se puede enviar.
    fireEvent.click(submitBtn);
    expect(fetchMock).toHaveBeenCalledTimes(1); // solo el GET inicial

    // Acepta privacidad y prueba validación de campos vacíos.
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(submitBtn);
    await waitFor(() => expect(screen.getByText(/Ingresa tu nombre/i)).toBeTruthy());

    // Registro exitoso (sin PII en la respuesta).
    fireEvent.change(screen.getByLabelText(/Nombre completo/i), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText(/Celular \/ WhatsApp/i), { target: { value: '999888777' } });
    fireEvent.click(submitBtn);
    await waitFor(() => expect(screen.getByText(/Tu número quedó afiliado/i)).toBeTruthy());
  });

  it('muestra error cuando el club no existe', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Restaurante no disponible.' }),
    });
    render(<ClubJoinClient empresaId="bad" />);
    await waitFor(() => expect(screen.getByText(/Restaurante no disponible/i)).toBeTruthy());
  });
});

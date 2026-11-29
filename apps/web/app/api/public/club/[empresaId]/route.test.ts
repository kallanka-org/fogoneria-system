import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';
import { GET, POST } from './route';

describe('api/public/club/[empresaId] route', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('proxea GET y POST y devuelve 502 si el backend no responde', async () => {
    fetchMock.mockResolvedValueOnce({
      status: 200,
      text: async () => JSON.stringify({ nombre: 'La Fogonería' }),
      headers: new Headers({ 'content-type': 'application/json' }),
    });
    const resGet = await GET({} as NextRequest, { params: Promise.resolve({ empresaId: 'e1' }) });
    expect(resGet.status).toBe(200);

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const resErr = await GET({} as NextRequest, { params: Promise.resolve({ empresaId: 'e1' }) });
    expect(resErr.status).toBe(502);

    fetchMock.mockResolvedValueOnce({
      status: 201,
      text: async () => JSON.stringify({ alreadyRegistered: false }),
      headers: new Headers({ 'content-type': 'application/json' }),
    });
    const resPost = await POST(
      { text: async () => '{"nombre":"Ana"}' } as unknown as NextRequest,
      { params: Promise.resolve({ empresaId: 'e1' }) },
    );
    expect(resPost.status).toBe(201);

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const resPostErr = await POST(
      { text: async () => '{}' } as unknown as NextRequest,
      { params: Promise.resolve({ empresaId: 'e1' }) },
    );
    expect(resPostErr.status).toBe(502);
  });
});

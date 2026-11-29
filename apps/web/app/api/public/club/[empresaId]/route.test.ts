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

  it('limita los POST públicos por IP', async () => {
    fetchMock.mockResolvedValue({
      status: 201,
      text: async () => JSON.stringify({ registrado: true }),
      headers: new Headers({ 'content-type': 'application/json' }),
    });
    const req = {
      headers: new Headers({ 'x-forwarded-for': '203.0.113.99' }),
      text: async () => '{"nombre":"Ana","telefono":"999111222","aceptaPrivacidad":true}',
    } as unknown as NextRequest;

    for (let i = 0; i < 10; i += 1) {
      const res = await POST(req, { params: Promise.resolve({ empresaId: 'e1' }) });
      expect(res.status).toBe(201);
    }
    const blocked = await POST(req, { params: Promise.resolve({ empresaId: 'e1' }) });
    expect(blocked.status).toBe(429);
  });
});

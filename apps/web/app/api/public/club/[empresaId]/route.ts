import { NextResponse, type NextRequest } from "next/server";

function trimTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url.charCodeAt(end - 1) === 47) end -= 1;
  return url.slice(0, end);
}

const API_BASE = trimTrailingSlashes(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1",
);

type RouteContext = { params: Promise<{ empresaId: string }> };
type Bucket = { count: number; resetAt: number };

const BUCKETS = new Map<string, Bucket>();
const MAX_BUCKETS = 5_000;

function pruneBuckets(now: number): void {
  for (const [key, bucket] of BUCKETS) {
    if (bucket.resetAt <= now) BUCKETS.delete(key);
  }
}

function allow(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (BUCKETS.size > MAX_BUCKETS) pruneBuckets(now);
  const bucket = BUCKETS.get(key);
  if (!bucket || bucket.resetAt <= now) {
    BUCKETS.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  if (bucket.count >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  bucket.count += 1;
  return { ok: true, retryAfter: 0 };
}

function clientKey(req: NextRequest): string {
  const forwarded = req.headers?.get?.("x-forwarded-for");
  const real = req.headers?.get?.("x-real-ip");
  return (forwarded?.split(",")[0] ?? real ?? "desconocida").trim() || "desconocida";
}

function tooMany(retryAfter: number): NextResponse {
  return NextResponse.json(
    { message: `Demasiadas solicitudes. Vuelve a intentarlo en ${retryAfter}s.` },
    {
      status: 429,
      headers: { "retry-after": String(retryAfter), "cache-control": "no-store" },
    },
  );
}

/** Proxy público (sin sesión) para leer info del club de fidelización por QR. */
export async function GET(req: NextRequest, context: RouteContext) {
  const gate = allow(`get:${clientKey(req)}`, 120, 60_000);
  if (!gate.ok) return tooMany(gate.retryAfter);

  const { empresaId } = await context.params;
  try {
    const upstream = await fetch(`${API_BASE}/crm/public/${encodeURIComponent(empresaId)}`, {
      cache: "no-store",
    });
    const body = await upstream.text();
    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
        "cache-control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { message: "No se pudo conectar con el servidor del restaurante." },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}

/** Proxy público (sin sesión) para afiliar a un comensal vía QR de mesa. */
export async function POST(req: NextRequest, context: RouteContext) {
  const gate = allow(`post:${clientKey(req)}`, 10, 600_000);
  if (!gate.ok) return tooMany(gate.retryAfter);

  const { empresaId } = await context.params;
  try {
    const payload = await req.text();
    if (payload.length > 10_000) {
      return NextResponse.json(
        { message: "La solicitud es demasiado grande." },
        { status: 413, headers: { "cache-control": "no-store" } },
      );
    }
    const upstream = await fetch(
      `${API_BASE}/crm/public/${encodeURIComponent(empresaId)}/join`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
      },
    );
    const body = await upstream.text();
    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
        "cache-control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { message: "No se pudo registrar tu afiliación en este momento." },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}

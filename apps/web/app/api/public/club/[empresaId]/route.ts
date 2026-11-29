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

/** Proxy público (sin sesión) para leer info del club de fidelización por QR. */
export async function GET(_req: NextRequest, context: RouteContext) {
  const { empresaId } = await context.params;
  try {
    const upstream = await fetch(`${API_BASE}/crm/public/${encodeURIComponent(empresaId)}`, {
      cache: "no-store",
    });
    const body = await upstream.text();
    return new NextResponse(body, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { message: "No se pudo conectar con el servidor del restaurante." },
      { status: 502 },
    );
  }
}

/** Proxy público (sin sesión) para afiliar a un comensal vía QR de mesa. */
export async function POST(req: NextRequest, context: RouteContext) {
  const { empresaId } = await context.params;
  try {
    const payload = await req.text();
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
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { message: "No se pudo registrar tu afiliación en este momento." },
      { status: 502 },
    );
  }
}

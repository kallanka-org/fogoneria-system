"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flame, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/fields";
import { Badge } from "@/components/ui/Badge";

type ClubInfo = {
  empresaId: string;
  nombre: string;
  puntosPorMoneda: number;
  umbralFrecuente: number;
  umbralVip: number;
};

type JoinResult = {
  alreadyRegistered: boolean;
  cliente: {
    id: string;
    nombre: string;
    telefono: string;
    segmento: string;
    puntos: number;
    visitas: number;
  };
};

/** Vista pública móvil para auto-afiliación de comensales mediante QR de mesa. */
export function ClubJoinClient({ empresaId }: { empresaId: string }) {
  const [info, setInfo] = useState<ClubInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<JoinResult | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    void fetch(`/api/public/club/${encodeURIComponent(empresaId)}`, {
      signal: ctrl.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(data.message ?? "Restaurante no disponible.");
        }
        return (await res.json()) as ClubInfo;
      })
      .then((data) => {
        if (!ctrl.signal.aborted) setInfo(data);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setLoadError(err instanceof Error ? err.message : "No se pudo cargar el club.");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [empresaId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim()) {
      setSubmitError("Ingresa tu nombre y número de celular.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/public/club/${encodeURIComponent(empresaId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nombre: nombre.trim(), telefono: telefono.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as JoinResult & { message?: string };
      if (!res.ok) {
        throw new Error(data.message ?? "No se pudo completar tu registro.");
      }
      setResult(data);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "No se pudo completar tu registro.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-canvas flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-surface rounded-2xl border border-ink-900/10 shadow-xl p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <span className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center mb-3">
            <Flame size={24} strokeWidth={2} />
          </span>
          <p className="text-xs font-medium uppercase tracking-wide text-primary">
            Club de Fidelización
          </p>
          <h1 className="text-section font-medium text-ink-900 mt-1">
            {loading ? "Cargando…" : (info?.nombre ?? "Fogonería")}
          </h1>
          {info && (
            <p className="text-sm text-ink-600 mt-2">
              Gana <strong className="text-ink-900">{info.puntosPorMoneda} punto(s)</strong> por
              cada <strong className="text-ink-900">S/ 1.00</strong> de consumo y accede a
              beneficios exclusivos y reservas preferentes.
            </p>
          )}
        </div>

        {loadError && (
          <p className="text-sm text-danger text-center py-4" role="alert">
            {loadError}
          </p>
        )}

        {!loading && info && !result && (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <Field label="Nombre completo" htmlFor="club-nombre">
              <TextInput
                id="club-nombre"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Sebastián Torres"
                autoComplete="name"
              />
            </Field>
            <Field
              label="Celular / WhatsApp"
              htmlFor="club-telefono"
              hint="Lo usarás para acumular puntos al pagar y para tus reservas."
            >
              <TextInput
                id="club-telefono"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="+51 987 654 321"
                autoComplete="tel"
              />
            </Field>

            {submitError && (
              <p className="text-sm text-danger text-center" role="alert">
                {submitError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Afiliando…" : "Unirme al Club"}
            </Button>
          </form>
        )}

        {result && (
          <div className="text-center space-y-4 py-2">
            <div className="inline-flex w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 items-center justify-center">
              <CheckCircle2 size={26} />
            </div>
            <div>
              <h2 className="text-lg font-medium text-ink-900">
                {result.alreadyRegistered
                  ? `¡Hola de nuevo, ${result.cliente.nombre}!`
                  : `¡Bienvenido, ${result.cliente.nombre}!`}
              </h2>
              <p className="text-sm text-ink-600 mt-1">
                {result.alreadyRegistered
                  ? "Tu celular ya está afiliado en nuestro club."
                  : "Ya eres parte de nuestro club de clientes."}
              </p>
            </div>

            <div className="rounded-xl bg-canvas border border-ink-900/10 p-4 flex items-center justify-around">
              <div>
                <p className="text-xs text-ink-400 uppercase">Puntos</p>
                <p className="text-display font-medium text-ink-900 tnum">
                  {result.cliente.puntos}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400 uppercase">Nivel</p>
                <div className="mt-1">
                  <Badge tone="success" dot>
                    {result.cliente.segmento}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs text-ink-400 uppercase">Visitas</p>
                <p className="text-display font-medium text-ink-900 tnum">
                  {result.cliente.visitas}
                </p>
              </div>
            </div>

            <p className="text-xs text-ink-400 flex items-center justify-center gap-1.5">
              <Sparkles size={14} className="text-primary shrink-0" />
              Indica tu celular <strong className="text-ink-900">{result.cliente.telefono}</strong> al pagar para sumar puntos.
            </p>
          </div>
        )}
      </div>

      <p className="text-xs text-ink-400 mt-6">Impulsado por Fogonería</p>
    </main>
  );
}

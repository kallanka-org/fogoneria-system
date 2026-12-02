"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flame, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";

type ClubInfo = {
  empresaId: string;
  nombre: string;
  puntosPorMoneda: number;
  umbralFrecuente: number;
  umbralVip: number;
};

type JoinResult = {
  registrado: boolean;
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
  const [acepta, setAcepta] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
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
    const telefonoLimpio = telefono.replace(/\D/g, "");
    if (!nombre.trim() || !telefonoLimpio) {
      setSubmitError("Ingresa tu nombre y número de celular.");
      return;
    }
    if (!acepta) {
      setSubmitError("Debes aceptar la política de privacidad para unirte al club.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/public/club/${encodeURIComponent(empresaId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          telefono: telefonoLimpio,
          aceptaPrivacidad: true,
        }),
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

            <label className="flex items-start gap-2 text-xs text-ink-600">
              <input
                type="checkbox"
                checked={acepta}
                onChange={(e) => setAcepta(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Acepto que {info?.nombre ?? "el restaurante"} trate mi nombre y celular
                para gestionar el club de fidelización, según la{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setPrivacyOpen(true);
                  }}
                  className="underline text-ink-900 cursor-pointer"
                >
                  política de privacidad
                </button>
                .
              </span>
            </label>

            {submitError && (
              <p className="text-sm text-danger text-center" role="alert">
                {submitError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={submitting || !acepta}>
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
              <h2 className="text-lg font-medium text-ink-900">¡Listo!</h2>
              <p className="text-sm text-ink-600 mt-1">
                Tu número quedó afiliado al club de {info?.nombre ?? "Fogonería"}.
                Indícalo al pagar para sumar puntos.
              </p>
              <p className="text-xs text-ink-400 mt-2">
                Si ya eras cliente, tus puntos y visitas se mantienen. Pide el detalle en caja.
              </p>
            </div>

            <p className="text-xs text-ink-400 flex items-center justify-center gap-1.5">
              <Sparkles size={14} className="text-primary shrink-0" />
              Sin contraseñas ni datos de tarjeta en el formulario.
            </p>
          </div>
        )}
      </div>

      <p className="text-xs text-ink-400 mt-6">Impulsado por Fogonería</p>

      {privacyOpen && (
        <Modal
          onClose={() => setPrivacyOpen(false)}
          title="Política de privacidad"
          footer={
            <>
              <Button variant="ghost" onClick={() => setPrivacyOpen(false)}>
                Volver al formulario
              </Button>
              <Button
                onClick={() => {
                  setAcepta(true);
                  setPrivacyOpen(false);
                }}
              >
                Aceptar y volver
              </Button>
            </>
          }
        >
          <div className="space-y-3 text-sm text-ink-600">
            <p>
              <strong className="text-ink-900">{info?.nombre ?? "El restaurante"}</strong>{" "}
              utiliza tu nombre y número de celular únicamente para gestionar tu afiliación al
              club de fidelización, acumular puntos por consumo y facilitar tus reservas.
            </p>
            <p>
              No solicitamos contraseñas ni datos bancarios, y no compartimos tu información con
              terceros ajenos a la operación del servicio. Puedes solicitar la actualización o
              baja de tus datos en cualquier momento directamente en el local.
            </p>
            <p className="text-xs text-ink-400 pt-1">
              ¿Deseas leer el documento legal completo?{" "}
              <a
                href="/privacidad"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-ink-900"
              >
                Abrir en una pestaña nueva
              </a>
              .
            </p>
          </div>
        </Modal>
      )}
    </main>
  );
}

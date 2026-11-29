"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, TextInput } from "@/components/ui/fields";
import { KpiCard } from "@/components/ui/KpiCard";
import { useLoyaltyData } from "@/components/dashboard/hooks/use-loyalty-data";
import { useSession } from "@/components/dashboard/providers/session";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { crmApi } from "./api";

/** Fidelización: regla de puntos conectada a `crmApi.config()` (fallback demo sin sesión). */
export function LoyaltyPage() {
  const { currentUser } = useSession();
  const { notify } = useNotifications();
  const { customers, coupons } = useLoyaltyData();
  const hasSession = Boolean(currentUser?.empresaId);

  const [puntosPorMoneda, setPuntosPorMoneda] = useState(1);
  const [caducidadMeses, setCaducidadMeses] = useState(12);
  const [umbralFrecuente, setUmbralFrecuente] = useState(5);
  const [umbralVip, setUmbralVip] = useState(15);
  const [saving, setSaving] = useState(false);
  const [configLoaded, setConfigLoaded] = useState(!hasSession);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasSession) return;
    const ctrl = new AbortController();
    void crmApi
      .config(ctrl.signal)
      .then((cfg) => {
        if (ctrl.signal.aborted) return;
        setPuntosPorMoneda(cfg.puntosPorMoneda);
        setCaducidadMeses(cfg.caducidadMeses);
        setUmbralFrecuente(cfg.umbralFrecuente);
        setUmbralVip(cfg.umbralVip);
        setConfigLoaded(true);
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setConfigError(
          err instanceof Error ? err.message : "No se pudo cargar la regla actual.",
        );
      });
    return () => ctrl.abort();
  }, [hasSession]);

  const points = customers.reduce((s, x) => s + x.points, 0);
  const redeemed = coupons.reduce((s, x) => s + x.used, 0);

  const saveConfig = async () => {
    if (!configLoaded && hasSession) return;
    if (!hasSession) {
      notify("Regla actualizada", `1 sol = ${puntosPorMoneda} punto(s).`);
      return;
    }
    setSaving(true);
    try {
      await crmApi.actualizarConfig({
        puntosPorMoneda,
        caducidadMeses,
        umbralFrecuente,
        umbralVip,
      });
      notify("Regla de lealtad guardada", `Por cada S/ 1.00 el cliente recibe ${puntosPorMoneda} punto(s).`);
    } catch (err) {
      notify("No se pudo guardar la regla", err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <KpiCard
          label="Puntos circulando"
          value={points.toLocaleString("es-PE")}
          hint={`en ${customers.length} clientes`}
        />
        <KpiCard label="Cupones canjeados" value={String(redeemed)} hint="acumulados" />
        <KpiCard
          label="Umbral VIP"
          value={`${umbralVip} visitas`}
          hint={`Frecuente desde ${umbralFrecuente}`}
        />
      </div>

      <Card className="mb-4">
        <h3 className="text-sm font-medium text-ink-900 mb-1">Regla de acumulación de puntos</h3>
        <p className="text-xs text-ink-400 mb-4">
          Configura cuántos puntos gana el comensal por cada S/ 1.00 consumido y los umbrales de segmentación.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <Field label="Puntos por S/ 1.00">
            <TextInput
              type="number"
              min={1}
              value={puntosPorMoneda}
              onChange={(e) => setPuntosPorMoneda(Math.max(1, Number(e.target.value) || 1))}
              aria-label="Puntos por sol"
            />
          </Field>
          <Field label="Caducidad (meses)">
            <TextInput
              type="number"
              min={1}
              value={caducidadMeses}
              onChange={(e) => setCaducidadMeses(Math.max(1, Number(e.target.value) || 1))}
            />
          </Field>
          <Field label="Visitas Frecuente">
            <TextInput
              type="number"
              min={1}
              value={umbralFrecuente}
              onChange={(e) => setUmbralFrecuente(Math.max(1, Number(e.target.value) || 1))}
            />
          </Field>
          <Field label="Visitas VIP">
            <TextInput
              type="number"
              min={2}
              value={umbralVip}
              onChange={(e) => setUmbralVip(Math.max(2, Number(e.target.value) || 2))}
            />
          </Field>
        </div>

        <div className="flex justify-end">
          <Button disabled={saving || (hasSession && !configLoaded)} onClick={() => void saveConfig()}>
            {saving ? "Guardando…" : "Guardar regla"}
          </Button>
        </div>
        {configError && (
          <p className="text-xs text-danger text-right mt-2" role="alert">
            {configError}
          </p>
        )}
      </Card>
    </div>
  );
}

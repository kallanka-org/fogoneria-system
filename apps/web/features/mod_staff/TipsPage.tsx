"use client";

import { useCallback, useEffect, useState } from "react";
import { diaLima } from "@fogoneria/kernel";
import type {
  PozoPropina,
  PozoPropinaDetalle,
  PropinasDiaResumen,
} from "@fogoneria/contracts/mod_staff";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { KpiCard } from "@/components/ui/KpiCard";
import { Modal } from "@/components/ui/Modal";
import { TextInput } from "@/components/ui/fields";
import { TableCard, THead, TH, TR, TD } from "@/components/ui/data-table";
import { useSession } from "@/components/dashboard/providers/session";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { useActiveBranchId } from "@/components/dashboard/hooks/use-active-branch";
import { StaffModule } from "./StaffModule";
import { rrhhApi } from "./api";

/**
 * Propinas reales: muestra el acumulado del día por trabajador (conectado a
 * órdenes cobradas en Caja) y la gestión/historial de pozos de propinas.
 */
export function TipsPage() {
  const { hasSession, currentUser } = useSession();
  const { notify } = useNotifications();
  const activeBranchId = useActiveBranchId();

  const [fecha, setFecha] = useState(() => diaLima());
  const [resumen, setResumen] = useState<PropinasDiaResumen | null>(null);
  const [pozos, setPozos] = useState<PozoPropina[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [detalle, setDetalle] = useState<PozoPropinaDetalle | null>(null);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  const canManage = currentUser?.role === "admin" || currentUser?.role === "sucursal";

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSession) return;
      setLoading(true);
      setError(null);
      try {
        const sucursalId = activeBranchId ?? undefined;
        const [porTrabajador, listaPozos] = await Promise.all([
          rrhhApi.listPropinasPorTrabajador({ sucursalId, fecha, signal }),
          rrhhApi.listPozos({ sucursalId, signal }),
        ]);
        setResumen(porTrabajador);
        setPozos(listaPozos);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : "No se pudieron cargar las propinas.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [hasSession, activeBranchId, fecha],
  );

  useEffect(() => {
    if (!hasSession) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void refresh(controller.signal);
    }, 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [hasSession, refresh]);

  if (!hasSession) {
    return <StaffModule tab="propinas" />;
  }

  const handleCalcular = async () => {
    if (!activeBranchId) {
      notify("Elige una sucursal", "El pozo de propinas se calcula por sucursal.");
      return;
    }
    setBusy(true);
    try {
      const pozo = await rrhhApi.calcularPozo({
        fecha,
        ...(activeBranchId ? { sucursalId: activeBranchId } : {}),
      });
      notify(
        "Pozo calculado",
        `Total S/ ${pozo.total.toFixed(2)} repartido entre ${pozo.beneficiarios} persona(s).`,
      );
      await refresh();
    } catch (err) {
      notify(
        "No se pudo calcular el pozo",
        err instanceof Error ? err.message : "Verifica que haya propinas y asistencia marcada.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmar = async (pozo: PozoPropina) => {
    setBusy(true);
    try {
      await rrhhApi.confirmarPozo(pozo.id);
      notify("Pozo repartido", `Confirmado S/ ${pozo.total.toFixed(2)} del ${pozo.fecha.slice(0, 10)}.`);
      await refresh();
    } catch (err) {
      notify("No se pudo confirmar", err instanceof Error ? err.message : "Reintenta.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerDetalle = async (pozo: PozoPropina) => {
    setLoadingDetalle(true);
    try {
      const full = await rrhhApi.getPozo(pozo.id);
      setDetalle(full);
    } catch (err) {
      notify("No se pudo cargar el detalle", err instanceof Error ? err.message : "Reintenta.");
    } finally {
      setLoadingDetalle(false);
    }
  };

  const totalDia = resumen?.total ?? 0;
  const trabajadores = resumen?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Propinas cobradas"
          value={`S/ ${totalDia.toFixed(2)}`}
          hint={`fecha ${fecha}`}
        />
        <KpiCard
          label="Trabajadores con propina"
          value={String(trabajadores.length)}
          hint="registrados en cobros"
        />
        <KpiCard
          label="Pozos históricos"
          value={String(pozos.length)}
          hint={`${pozos.filter((p) => p.estado === "REPARTIDO").length} repartidos`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="tips-date" className="text-xs font-medium text-ink-600">
            Fecha
          </label>
          <TextInput
            id="tips-date"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="w-auto tnum"
          />
        </div>
        {canManage && (
          <Button type="button" onClick={handleCalcular} disabled={busy || totalDia <= 0}>
            Calcular pozo del día
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {/* Sección 1: Propinas nominales por trabajador (conectadas a Caja/Órdenes) */}
      <Card>
        <div className="mb-4">
          <h3 className="text-base font-medium text-ink-900">
            Propinas por trabajador ({fecha})
          </h3>
          <p className="text-xs text-ink-400 mt-0.5">
            Monto acumulado en cuentas cobradas que corresponde entregar desde Caja a cada mesero.
          </p>
        </div>
        {loading ? (
          <p className="text-sm text-ink-400">Cargando propinas...</p>
        ) : trabajadores.length === 0 ? (
          <p className="text-sm text-ink-400">
            No se registraron propinas cobradas para esta fecha.
          </p>
        ) : (
          <div className="divide-y divide-ink-900/[0.06]">
            {trabajadores.map((t) => (
              <div
                key={t.meseroId ?? t.nombre}
                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium text-ink-900">{t.nombre}</p>
                  <p className="text-xs text-ink-400">
                    {t.ordenes} {t.ordenes === 1 ? "orden con propina" : "órdenes con propina"}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-primary">
                  S/ {t.monto.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Sección 2: Historial de pozos calculados */}
      <TableCard>
        <THead>
          <tr>
            <TH>Fecha del pozo</TH>
            <TH>Total</TH>
            <TH>Beneficiarios</TH>
            <TH>Estado</TH>
            <TH className="text-right">Acciones</TH>
          </tr>
        </THead>
        <tbody>
          {pozos.length === 0 ? (
            <TR>
              <TD colSpan={5} className="text-center text-ink-400 py-6">
                Aún no hay pozos de propinas calculados.
              </TD>
            </TR>
          ) : (
            pozos.map((p) => (
              <TR key={p.id}>
                <TD tone="strong">{p.fecha.slice(0, 10)}</TD>
                <TD tone="strong" className="tabular-nums">
                  S/ {p.total.toFixed(2)}
                </TD>
                <TD>{p.beneficiarios} persona(s)</TD>
                <TD>
                  <Badge tone={p.estado === "REPARTIDO" ? "success" : "warning"}>
                    {p.estado === "REPARTIDO" ? "Repartido" : "Calculado"}
                  </Badge>
                </TD>
                <TD className="text-right">
                  <div className="inline-flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={loadingDetalle}
                      onClick={() => handleVerDetalle(p)}
                    >
                      Ver detalle
                    </Button>
                    {canManage && p.estado === "CALCULADO" && (
                      <Button
                        type="button"
                        disabled={busy}
                        onClick={() => handleConfirmar(p)}
                      >
                        Confirmar reparto
                      </Button>
                    )}
                  </div>
                </TD>
              </TR>
            ))
          )}
        </tbody>
      </TableCard>

      {detalle && (
        <Modal
          onClose={() => setDetalle(null)}
          title={`Reparto del ${detalle.fecha.slice(0, 10)}`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-ink-900/[0.03] px-4 py-3 text-sm">
              <span className="text-ink-600">Total del pozo</span>
              <span className="font-semibold tabular-nums text-ink-900">
                S/ {detalle.total.toFixed(2)}
              </span>
            </div>
            <div className="divide-y divide-ink-900/[0.06]">
              {detalle.repartos.map((r) => (
                <div
                  key={r.empleadoId}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <span className="text-ink-900">{r.empleado}</span>
                  <span className="font-medium tabular-nums text-primary">
                    S/ {r.monto.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

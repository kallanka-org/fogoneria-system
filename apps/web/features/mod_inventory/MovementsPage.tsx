"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { TextInput } from "@/components/ui/fields";
import { KpiCard } from "@/components/ui/KpiCard";
import { TableCard, THead, TH, TR, TD } from "@/components/ui/data-table";
import { useBranchScope } from "@/components/dashboard/hooks/use-branch-scope";
import { useSession } from "@/components/dashboard/providers/session";
import { useInventory } from "@/features/mod_inventory/provider";
import type { StockMovement } from "@/lib/erp";
import { inventarioApi, kardexRowFromApi, semaforoDeStock } from "./api";

type FilterType = "Todos" | "Entrada" | "Salida" | "Merma" | "Ajuste";

const badgeTone = (type: string): "success" | "neutral" | "warning" | "danger" => {
  if (type === "Entrada") return "success";
  if (type === "Merma") return "danger";
  if (type === "Ajuste") return "warning";
  return "neutral";
};

type KardexRow = StockMovement & { stockResultante?: string; rawType?: string };

/** Inventario · Kardex: historial completo de entradas, consumos, mermas y ajustes. */
export function MovementsPage() {
  const { hasSession, currentUser } = useSession();
  const { activeBranchId } = useBranchScope();
  const { movements } = useInventory();

  const [filter, setFilter] = useState<FilterType>(() => {
    try {
      if (typeof window === "undefined") return "Todos";
      const t = new URLSearchParams(window.location.search).get("tipo");
      return t === "Entrada" || t === "Salida" || t === "Merma" || t === "Ajuste" ? t : "Todos";
    } catch {
      return "Todos";
    }
  });
  const [query, setQuery] = useState("");
  const [apiRows, setApiRows] = useState<KardexRow[]>([]);
  const [semaforo, setSemaforo] = useState<{
    agotados: number;
    bajos: number;
    optimos: number;
  } | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const sucursalQuery =
    currentUser?.role === "admin" && activeBranchId && activeBranchId.length > 20
      ? activeBranchId
      : undefined;

  useEffect(() => {
    if (!hasSession) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setApiError(null);
      Promise.all([
        inventarioApi.movimientos({
          sucursalId: sucursalQuery,
          limit: 200,
          signal: controller.signal,
        }),
        inventarioApi.stock({ sucursalId: sucursalQuery, signal: controller.signal }),
      ])
        .then(([kardex, stock]) => {
          setSemaforo(semaforoDeStock(stock));
          setApiRows(
            kardex.items.map((movimiento, indice) => kardexRowFromApi(movimiento, indice)),
          );
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setApiError(
            error instanceof Error ? error.message : "No se pudo cargar el kardex.",
          );
        });
    }, 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [hasSession, sucursalQuery]);

  const base: KardexRow[] = hasSession ? apiRows : movements;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return base.filter((m) => {
      const displayType = m.rawType ?? m.type;
      if (filter !== "Todos" && displayType !== filter) return false;
      if (!q) return true;
      return (
        m.ingredient.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q)
      );
    });
  }, [base, filter, query]);

  const entradas = base.filter((m) => (m.rawType ?? m.type) === "Entrada").length;
  const salidas = base.filter((m) => (m.rawType ?? m.type) === "Salida").length;
  const mermas = base.filter((m) => (m.rawType ?? m.type) === "Merma").length;
  const ajustes = base.filter((m) => (m.rawType ?? m.type) === "Ajuste").length;

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard label="Movimientos" value={String(base.length)} hint="en el kardex" />
        <KpiCard label="Entradas" value={String(entradas)} hint="compras y reversiones" />
        <KpiCard label="Salidas" value={String(salidas)} hint="consumo de platos" />
        <KpiCard
          label="Mermas y ajustes"
          value={String(mermas + ajustes)}
          hint={`${mermas} merma(s) · ${ajustes} ajuste(s)`}
        />
      </div>

      {apiError && (
        <Card className="mb-4">
          <p className="text-sm text-danger" role="alert">
            {apiError}
          </p>
        </Card>
      )}

      {semaforo && (
        <p className="mb-3 text-sm text-ink-400">
          Semáforo actual: <strong className="text-ink-900">{semaforo.agotados}</strong> agotados ·{" "}
          <strong className="text-ink-900">{semaforo.bajos}</strong> bajos ·{" "}
          <strong className="text-ink-900">{semaforo.optimos}</strong> óptimos
        </p>
      )}

      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["Todos", "Entrada", "Salida", "Merma", "Ajuste"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-4 h-10 rounded-full text-nav font-medium cursor-pointer transition-colors ${
                filter === f
                  ? "bg-primary text-white"
                  : "bg-surface text-ink-600 border border-ink-900/15 hover:border-primary/40"
              }`}
            >
              {f === "Todos"
                ? "Todos"
                : f === "Entrada"
                  ? "Entradas"
                  : f === "Salida"
                    ? "Salidas"
                    : f === "Merma"
                      ? "Mermas"
                      : "Ajustes"}
            </button>
          ))}
        </div>
        <TextInput
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por insumo o motivo"
          aria-label="Buscar en kardex"
          className="w-full sm:w-64"
        />
      </div>

      {rows.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-400">
            {base.length === 0
              ? "Aún no hay movimientos registrados. Cuando entregues comandas o registres entradas/mermas, aparecerán aquí."
              : "Ningún movimiento coincide con el filtro actual."}
          </p>
        </Card>
      ) : (
        <TableCard>
          <THead>
            <tr>
              <TH>Fecha / Hora</TH>
              <TH>Tipo</TH>
              <TH>Insumo</TH>
              <TH>Cantidad</TH>
              {hasSession && <TH>Stock resultante</TH>}
              <TH>Motivo</TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((m) => {
              const displayType = m.rawType ?? m.type;
              return (
                <TR key={m.id}>
                  <TD tone="muted" nowrap>
                    <span className="text-nav">{m.datetime}</span>
                  </TD>
                  <TD>
                    <Badge tone={badgeTone(displayType)} dot>
                      {displayType}
                    </Badge>
                  </TD>
                  <TD tone="strong">{m.ingredient}</TD>
                  <TD tone="strong" nowrap className="tnum">
                    {m.qty}
                  </TD>
                  {hasSession && (
                    <TD tone="muted" nowrap className="tnum">
                      {m.stockResultante ?? "—"}
                    </TD>
                  )}
                  <TD>{m.reason}</TD>
                </TR>
              );
            })}
          </tbody>
        </TableCard>
      )}
    </div>
  );
}

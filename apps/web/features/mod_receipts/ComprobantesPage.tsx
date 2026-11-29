"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Select, Textarea, TextInput } from "@/components/ui/fields";
import { KpiCard } from "@/components/ui/KpiCard";
import { Modal } from "@/components/ui/Modal";
import { Toolbar } from "@/components/ui/Toolbar";
import { TableCard, THead, TH, TR, TD } from "@/components/ui/data-table";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { useSession } from "@/components/dashboard/providers/session";
import { useWorkspaceActions } from "@/components/dashboard/providers/workspace-actions";
import { useReceipts } from "@/features/mod_receipts/provider";
import {
  fmtDateTime,
  fmtMoney,
  isValidDni,
  isValidRuc,
  nextReceiptNumber,
  nowIso,
  splitIgv,
} from "@/lib/domain";
import { canAnnulReceipt } from "@/lib/permissions";
import type { Receipt, ReceiptType } from "@/lib/erp";
import { listOrders, type ApiOrder } from "@/lib/orders-api";
import { comprobanteARecibo, comprobantesApi } from "./api";
import { exportReceiptsCsv, exportReceiptsExcel } from "./export-receipts";
import type { Comprobante } from "@fogoneria/contracts/mod_receipts";

function isActiveReceipt(status: Receipt["status"]): boolean {
  return status === "Pagada" || status === "Emitida";
}

function receiptTitle(type: ReceiptType): string {
  if (type === "01") return "FACTURA ELECTRÓNICA";
  if (type === "07") return "NOTA DE CRÉDITO ELECTRÓNICA";
  return "BOLETA DE VENTA ELECTRÓNICA";
}

function receiptShortType(type: ReceiptType): string {
  if (type === "01") return "Factura";
  if (type === "07") return "NC";
  return "Boleta";
}

/**
 * Comprobantes: bandeja fiscal unificada (consulta, filtros, impresión,
 * emisión de pendientes y anulación según rol).
 *
 * El cobro regular en Caja ya permite emitir boleta/factura en un solo paso;
 * esta vista centraliza el control fiscal, reimpresión, pendientes y anulaciones.
 */
export function ComprobantesPage() {
  const { hasSession, currentUser } = useSession();
  const {
    receipts,
    setReceipts,
    enviarSunat,
    generarResumenDiario,
    sunatContingencia,
    toggleSunatContingencia,
  } = useReceipts();
  const { annulReceipt } = useWorkspaceActions();
  const { notify } = useNotifications();

  const [modalOpen, setModalOpen] = useState(false);
  const [cdrTarget, setCdrTarget] = useState<Receipt | null>(null);
  const [printTarget, setPrintTarget] = useState<Receipt | null>(null);
  const [apiRows, setApiRows] = useState<Comprobante[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [paidOrders, setPaidOrders] = useState<ApiOrder[]>([]);
  const [ordenId, setOrdenId] = useState("");
  const [form, setForm] = useState({
    customer: "",
    total: "",
    source: "",
    receiptType: "03" as ReceiptType,
    docType: "" as "1" | "6" | "",
    docNumber: "",
  });
  const [annulTarget, setAnnulTarget] = useState<Receipt | null>(null);
  const [motivo, setMotivo] = useState("");

  // Filtros horizontales de la tabla
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | ReceiptType>("");
  const [statusFilter, setStatusFilter] = useState<"" | "vigente" | "anulada">("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [emitting, setEmitting] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [exportOpen]);

  const canAnnul = !hasSession || canAnnulReceipt(currentUser?.role);
  const canExport = !hasSession || canAnnulReceipt(currentUser?.role);

  /** Con sesión, los comprobantes salen de la API; sin sesión, del demo local. */
  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSession) return;
      setApiLoading(true);
      setApiError(null);
      try {
        const [lista, pagadas] = await Promise.all([
          comprobantesApi.listar({ limit: 100, signal }),
          listOrders({ estado: "PAGADA", limit: 50, signal }),
        ]);
        setApiRows(lista);
        setPaidOrders(pagadas.items);
      } catch (error) {
        if (signal?.aborted) return;
        setApiError(
          error instanceof Error ? error.message : "No se pudieron cargar los comprobantes.",
        );
      } finally {
        if (!signal?.aborted) setApiLoading(false);
      }
    },
    [hasSession],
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

  const rows: Receipt[] = useMemo(
    () => (hasSession ? apiRows.map(comprobanteARecibo) : receipts),
    [hasSession, apiRows, receipts],
  );

  /** Comandas PAGADAS que todavía no tienen ningún comprobante (ni vigente ni anulado/reembolsado). */
  const pendingOrders = useMemo(() => {
    const invoicedIds = new Set(apiRows.map((c) => c.ordenId));
    return paidOrders.filter((o) => !invoicedIds.has(o.id));
  }, [apiRows, paidOrders]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter && r.type !== typeFilter) return false;
      if (statusFilter === "vigente" && !isActiveReceipt(r.status)) return false;
      if (statusFilter === "anulada" && r.status !== "Anulada") return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.customer.toLowerCase().includes(q) ||
        r.docNumber.toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q)
      );
    });
  }, [rows, query, typeFilter, statusFilter]);

  const vigentes = useMemo(() => rows.filter((r) => isActiveReceipt(r.status)), [rows]);
  const anuladas = useMemo(() => rows.filter((r) => r.status === "Anulada"), [rows]);
  const totalFacturado = useMemo(
    () => vigentes.reduce((sum, r) => sum + r.total, 0),
    [vigentes],
  );

  const bajasPendientes = rows.filter(
    (r) => r.type === "03" && r.status === "Anulada" && r.bajaResumenId === "RC-pendiente",
  ).length;

  const nextNumber = useMemo(
    () => nextReceiptNumber(receipts, form.receiptType),
    [receipts, form.receiptType],
  );

  const docOk =
    form.docType === "" ||
    (form.docType === "1" ? isValidDni(form.docNumber) : isValidRuc(form.docNumber));
  const typeOk = form.receiptType === "03" || form.docType === "6";
  const canEmit = hasSession
    ? Boolean(ordenId) && docOk && typeOk
    : form.customer.trim() !== "" && Number(form.total) > 0 && docOk && typeOk;

  const openEmitModal = (preselectedOrderId?: string) => {
    if (preselectedOrderId) {
      setOrdenId(preselectedOrderId);
    } else if (hasSession && pendingOrders.length === 1 && !ordenId) {
      setOrdenId(pendingOrders[0].id);
    }
    setModalOpen(true);
  };

  const emit = async () => {
    if (!canEmit || emitting) return;
    setEmitting(true);
    try {
      if (hasSession) {
      try {
        const { comprobante } = await comprobantesApi.emitir({
          ordenId,
          tipo: form.receiptType === "01" ? "FACTURA" : "BOLETA",
          ...(form.docNumber ? { clienteRef: form.docNumber } : {}),
        });
        notify(
          "Comprobante emitido",
          `${comprobante.serieNumero} sobre ${comprobante.ordenNumero ?? comprobante.ordenId.slice(0, 8)}.`,
        );
        setModalOpen(false);
        setOrdenId("");
        setForm({
          customer: "",
          total: "",
          source: "",
          receiptType: "03",
          docType: "",
          docNumber: "",
        });
        await refresh();
      } catch (error) {
        notify(
          "No se pudo emitir",
          error instanceof Error ? error.message : "Revisa la comanda y vuelve a intentar.",
        );
      }
      return;
    }

    const total = Number(form.total);
    const { subtotal, igv } = splitIgv(total);
    const at = nowIso();
    const id = nextReceiptNumber(receipts, form.receiptType);
    const receipt: Receipt = {
      id,
      type: form.receiptType,
      at,
      date: fmtDateTime(at),
      customer: form.customer.trim(),
      docType: form.docType,
      docNumber: form.docNumber,
      subtotal,
      igv,
      total,
      status: "Pagada",
      source: form.source.trim()
        ? /^#PD-/i.test(form.source.trim())
          ? form.source.trim()
          : `Manual · ${form.source.trim()}`
        : "Venta directa",
      estadoSunat: "en_cola",
      intentosEnvio: 0,
    };
    setReceipts([receipt, ...receipts]);
    enviarSunat(receipt);
    notify("Comprobante emitido", `${id} para ${form.customer}.`);
    setModalOpen(false);
    setForm({
      customer: "",
      total: "",
      source: "",
      receiptType: "03",
      docType: "",
      docNumber: "",
    });
    } finally {
      setEmitting(false);
    }
  };

  const annul = async () => {
    if (!annulTarget || !motivo.trim()) return;

    if (hasSession) {
      const comprobante = apiRows.find((row) => row.serieNumero === annulTarget.id);
      if (!comprobante) {
        notify("No se pudo anular", "El comprobante ya no está en la lista: recarga.");
        return;
      }
      try {
        await comprobantesApi.anular(comprobante.id, motivo.trim());
        notify(
          "Comprobante anulado",
          `${annulTarget.id} · la reversión de caja y stock la aplica la base.`,
        );
        setAnnulTarget(null);
        setMotivo("");
        await refresh();
      } catch (error) {
        notify(
          "No se pudo anular",
          error instanceof Error ? error.message : "Vuelve a intentar.",
        );
      }
      return;
    }

    annulReceipt(annulTarget.id, motivo.trim());
    notify("Comprobante anulado", `${annulTarget.id} · reverso de caja registrado.`);
    setAnnulTarget(null);
    setMotivo("");
  };

  const handleExportCsv = () => {
    setExportOpen(false);
    exportReceiptsCsv(filteredRows);
    notify(
      "CSV exportado",
      `${filteredRows.length} comprobante(s) listos para Business Analytics / BI.`,
    );
  };

  const handleExportExcel = async () => {
    setExportOpen(false);
    setExporting(true);
    try {
      await exportReceiptsExcel(filteredRows);
      notify(
        "Excel exportado",
        `${filteredRows.length} comprobante(s) descargados con tabla y resumen.`,
      );
    } catch (error) {
      notify(
        "No se pudo exportar Excel",
        error instanceof Error ? error.message : "Intenta nuevamente.",
      );
    } finally {
      setExporting(false);
    }
  };

  const docLabel = (r: Receipt) =>
    r.docType === "1"
      ? `DNI ${r.docNumber}`
      : r.docType === "6"
        ? `RUC ${r.docNumber}`
        : r.docNumber
          ? r.docNumber
          : "Consumidor final";

  const sunatLabels: Record<
    Receipt["estadoSunat"],
    { label: string; tone: "success" | "danger" | "warning" | "neutral" }
  > = {
    aceptado: { label: "Aceptado", tone: "success" },
    rechazado: { label: "Rechazado", tone: "danger" },
    enviado: { label: "Enviado", tone: "warning" },
    en_cola: { label: "En cola", tone: "neutral" },
    anulado: { label: "Anulado", tone: "neutral" },
  };

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          label="Emitidos"
          value={String(rows.length)}
          hint="series B001 / F001 / NC01"
        />
        <KpiCard
          label="Facturado"
          value={fmtMoney(totalFacturado)}
          hint={`${vigentes.length} vigente(s)`}
        />
        <KpiCard
          label="Anulados"
          value={String(anuladas.length)}
          hint={anuladas.length === 0 ? "sin anulaciones" : "bajas / notas de crédito"}
        />
        <KpiCard
          label={hasSession ? "Pendientes de emitir" : "Bajas pendientes"}
          value={String(hasSession ? pendingOrders.length : bajasPendientes)}
          hint={hasSession ? "cobros sin comprobante" : "por resumen diario"}
        />
      </div>

      {hasSession && pendingOrders.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/70 px-4 py-3 dark:border-amber-800/60 dark:bg-amber-950/30">
          <p className="text-sm text-amber-900 dark:text-amber-200">
            Hay <strong className="font-semibold">{pendingOrders.length}</strong> comanda(s)
            cobrada(s) sin comprobante emitido. Recuerda que también puedes emitirlos directo al
            cobrar en Caja.
          </p>
          <Button
            variant="secondary"
            onClick={() => openEmitModal(pendingOrders[0].id)}
          >
            Emitir pendiente
          </Button>
        </div>
      )}

      <Toolbar
        left={
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <TextInput
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar serie, cliente o DNI/RUC"
              aria-label="Buscar comprobante"
              className="w-full sm:w-64"
            />
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "" | ReceiptType)}
              aria-label="Filtrar por tipo"
              className="w-full sm:w-40"
            >
              <option value="">Todos los tipos</option>
              <option value="03">Boleta</option>
              <option value="01">Factura</option>
              <option value="07">Nota de crédito</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "" | "vigente" | "anulada")}
              aria-label="Filtrar por estado"
              className="w-full sm:w-40"
            >
              <option value="">Todos los estados</option>
              <option value="vigente">Vigentes</option>
              <option value="anulada">Anuladas</option>
            </Select>
            <span className="text-xs text-ink-400 whitespace-nowrap">
              {apiLoading
                ? "Cargando…"
                : apiError
                  ? apiError
                  : `${filteredRows.length} de ${rows.length}`}
            </span>
          </div>
        }
        right={
          <div className="flex flex-wrap gap-2 justify-end">
            {!hasSession && (
              <>
                <Button
                  variant="secondary"
                  disabled={bajasPendientes === 0}
                  onClick={() => {
                    const res = generarResumenDiario();
                    if (res) {
                      notify(
                        "Resumen diario generado",
                        `${res.resumenId} · ${res.count} baja(s) comunicada(s).`,
                      );
                    }
                  }}
                >
                  Resumen diario ({bajasPendientes})
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    toggleSunatContingencia();
                    notify(
                      sunatContingencia ? "Contingencia desactivada" : "Contingencia activada",
                      sunatContingencia
                        ? "El envío a SUNAT vuelve a estar disponible."
                        : "Los CPE quedarán en cola: la venta no se detiene.",
                    );
                  }}
                >
                  Contingencia SUNAT: {sunatContingencia ? "ON" : "OFF"}
                </Button>
              </>
            )}
            {canExport && filteredRows.length > 0 && (
              <div ref={exportMenuRef} className="relative">
                <Button
                  variant="secondary"
                  disabled={exporting}
                  onClick={() => setExportOpen((v) => !v)}
                  aria-expanded={exportOpen}
                  aria-haspopup="menu"
                >
                  <Download size={15} className="mr-1.5" />
                  {exporting ? "Exportando…" : "Exportar"}
                  <ChevronDown size={14} className="ml-1.5 opacity-70" />
                </Button>
                {exportOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-ink-900/10 bg-surface p-1.5 shadow-lg z-30"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleExportExcel()}
                      className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-primary/[0.06] transition-colors cursor-pointer"
                    >
                      <FileSpreadsheet size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                      <span>
                        <span className="block font-medium text-ink-900">Excel (.xlsx)</span>
                        <span className="block text-xs text-ink-400">
                          Tabla formateada + hoja Resumen
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportCsv}
                      className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-primary/[0.06] transition-colors cursor-pointer"
                    >
                      <FileText size={16} className="mt-0.5 shrink-0 text-ink-500" />
                      <span>
                        <span className="block font-medium text-ink-900">CSV (.csv)</span>
                        <span className="block text-xs text-ink-400">
                          Tabla plana lista para BI / Power BI
                        </span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
            <Button onClick={() => openEmitModal()}>
              + Emitir comprobante
              {hasSession && pendingOrders.length > 0 ? ` (${pendingOrders.length})` : ""}
            </Button>
          </div>
        }
      />

      {filteredRows.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-400">
            {rows.length === 0
              ? "Aún no hay comprobantes emitidos. Al cobrar una comanda en Caja podrás emitir su boleta o factura al instante."
              : "Ningún comprobante coincide con los filtros seleccionados."}
          </p>
        </Card>
      ) : (
        <div id="comp-emitidos" className="scroll-mt-4">
          <TableCard>
            <THead>
              <tr>
                <TH>Número</TH>
                <TH>Fecha</TH>
                <TH>Cliente</TH>
                <TH>Documento</TH>
                <TH right>Total</TH>
                <TH>Estado</TH>
                <TH>SUNAT</TH>
                <TH right>Acciones</TH>
              </tr>
            </THead>
            <tbody>
              {filteredRows.map((r) => {
                const sunat = sunatLabels[r.estadoSunat];
                const active = isActiveReceipt(r.status);
                return (
                  <TR key={r.id}>
                    <TD tone="strong" nowrap>
                      <span className="tnum">{r.id}</span>
                      <span className="text-xs text-ink-400 ml-1.5">
                        {receiptShortType(r.type)}
                      </span>
                      {r.refId && (
                        <span className="text-xs text-ink-400 block">ref {r.refId}</span>
                      )}
                    </TD>
                    <TD tone="muted" nowrap>
                      <span className="text-nav">{r.date}</span>
                    </TD>
                    <TD tone="strong">
                      {r.customer}
                      {r.source && (
                        <span className="text-xs text-ink-400 block">{r.source}</span>
                      )}
                    </TD>
                    <TD>{docLabel(r)}</TD>
                    <TD tone="strong" nowrap className="tnum">
                      {fmtMoney(r.total)}
                    </TD>
                    <TD>
                      <Badge
                        tone={active ? "success" : r.status === "Anulada" ? "danger" : "neutral"}
                        dot
                      >
                        {r.status}
                      </Badge>
                    </TD>
                    <TD nowrap>
                      {hasSession ? (
                        <Badge tone="neutral" dot>
                          Pendiente de OSE
                        </Badge>
                      ) : (
                        <>
                          <Badge tone={sunat.tone} dot>
                            {sunat.label}
                          </Badge>
                          {r.bajaResumenId && (
                            <span className="text-xs text-ink-400 block mt-0.5">
                              {r.bajaResumenId}
                            </span>
                          )}
                        </>
                      )}
                    </TD>
                    <TD right nowrap>
                      <span className="flex items-center gap-3 justify-end">
                        <button
                          type="button"
                          onClick={() => setPrintTarget(r)}
                          className="inline-flex items-center gap-1 text-ink-500 hover:text-ink-900 font-medium text-nav cursor-pointer"
                        >
                          <Printer size={14} />
                          Ver
                        </button>
                        {!hasSession &&
                          r.status !== "Anulada" &&
                          (r.estadoSunat === "en_cola" || r.estadoSunat === "rechazado") && (
                            <button
                              type="button"
                              onClick={() => enviarSunat(r)}
                              className="text-ink-400 hover:text-ink-900 font-medium text-nav cursor-pointer"
                            >
                              {r.estadoSunat === "rechazado" ? "Reenviar" : "Enviar"}
                            </button>
                          )}
                        {!hasSession && r.cdr && (
                          <button
                            type="button"
                            onClick={() => setCdrTarget(r)}
                            className="text-ink-400 hover:text-ink-900 font-medium text-nav cursor-pointer"
                          >
                            CDR
                          </button>
                        )}
                        {active && canAnnul ? (
                          <button
                            type="button"
                            onClick={() => setAnnulTarget(r)}
                            className="text-ink-400 hover:text-persimmon-600 font-medium text-nav cursor-pointer"
                          >
                            Anular
                          </button>
                        ) : (
                          r.status === "Anulada" && (
                            <span
                              className="text-nav text-ink-400 max-w-36 truncate"
                              title={r.motivoAnulacion}
                            >
                              {r.motivoAnulacion ?? "-"}
                            </span>
                          )
                        )}
                      </span>
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </TableCard>
        </div>
      )}

      {printTarget && (
        <Modal
          onClose={() => setPrintTarget(null)}
          title={`Comprobante · ${printTarget.id}`}
          footer={
            <>
              <Button variant="ghost" onClick={() => setPrintTarget(null)}>
                Cerrar
              </Button>
              <Button
                onClick={() => {
                  if (typeof window !== "undefined") window.print();
                }}
              >
                <Printer size={15} className="mr-1.5" />
                Imprimir
              </Button>
            </>
          }
        >
          <div className="space-y-4 text-sm">
            <div className="text-center border-b border-ink-900/10 pb-3">
              <p className="text-base font-semibold text-ink-900">
                La Fogonería
              </p>
              <p className="text-xs font-medium tracking-wide text-ink-500 mt-0.5">
                {receiptTitle(printTarget.type)}
              </p>
              <p className="text-lg font-bold text-ink-900 tnum mt-1">{printTarget.id}</p>
            </div>

            <div className="grid grid-cols-2 gap-y-2 text-nav">
              <span className="text-ink-400">Fecha de emisión</span>
              <span className="text-right text-ink-800 tnum">{printTarget.date}</span>
              <span className="text-ink-400">Cliente</span>
              <span className="text-right text-ink-800">{printTarget.customer}</span>
              <span className="text-ink-400">Documento</span>
              <span className="text-right text-ink-800 tnum">{docLabel(printTarget)}</span>
              <span className="text-ink-400">Referencia</span>
              <span className="text-right text-ink-800">{printTarget.source || "—"}</span>
              <span className="text-ink-400">Estado</span>
              <span className="text-right">
                <Badge
                  tone={isActiveReceipt(printTarget.status) ? "success" : "danger"}
                  dot
                >
                  {printTarget.status}
                </Badge>
              </span>
            </div>

            <div className="rounded-2xl border border-ink-900/10 p-3.5 space-y-1.5">
              <div className="flex justify-between text-nav text-ink-600">
                <span>Op. Gravada</span>
                <span className="tnum">{fmtMoney(printTarget.subtotal)}</span>
              </div>
              <div className="flex justify-between text-nav text-ink-600">
                <span>IGV (18%)</span>
                <span className="tnum">{fmtMoney(printTarget.igv)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-ink-900 pt-2 border-t border-ink-900/10">
                <span>Importe total</span>
                <span className="tnum">{fmtMoney(printTarget.total)}</span>
              </div>
            </div>

            {printTarget.motivoAnulacion && (
              <p className="text-xs text-danger">
                Anulado: {printTarget.motivoAnulacion}
              </p>
            )}
            <p className="text-xs text-ink-400 text-center">
              Representación impresa del comprobante electrónico · Moneda: Soles (PEN).
            </p>
          </div>
        </Modal>
      )}

      {annulTarget && (
        <Modal
          onClose={() => {
            setAnnulTarget(null);
            setMotivo("");
          }}
          title={`Anular ${annulTarget.id}`}
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  setAnnulTarget(null);
                  setMotivo("");
                }}
              >
                Cancelar
              </Button>
              <Button variant="danger" disabled={!motivo.trim()} onClick={annul}>
                Anular comprobante
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-4">
            <p className="text-sm text-ink-600">
              {annulTarget.customer} · {fmtMoney(annulTarget.total)}. La anulación es
              irreversible, registra el reverso en caja y tiene efecto tributario:{" "}
              {annulTarget.type === "01"
                ? "se emitirá una nota de crédito (NC01) que modifica la factura."
                : "la boleta se dará de baja en el resumen diario (RC) del día."}
            </p>
            <Field label="Motivo de anulación" hint="Obligatorio para la auditoría.">
              <Textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej. Error en los datos del cliente"
                rows={3}
              />
            </Field>
          </div>
        </Modal>
      )}

      {cdrTarget && cdrTarget.cdr && (
        <Modal
          onClose={() => setCdrTarget(null)}
          title={`Constancia de recepción · ${cdrTarget.id}`}
          footer={
            <Button variant="ghost" onClick={() => setCdrTarget(null)}>
              Cerrar
            </Button>
          }
        >
          <div className="grid grid-cols-1 gap-3 text-sm">
            <div className="rounded-2xl border border-ink-900/10 p-3">
              <div className="flex justify-between text-nav text-ink-600">
                <span>Número de CDR</span>
                <span className="tnum">{cdrTarget.cdr.numero}</span>
              </div>
              <div className="flex justify-between text-nav text-ink-600">
                <span>Fecha</span>
                <span className="tnum">{fmtDateTime(cdrTarget.cdr.fecha)}</span>
              </div>
              <div className="flex justify-between text-nav text-ink-600">
                <span>Código de respuesta</span>
                <span className="tnum">{cdrTarget.cdr.codigo}</span>
              </div>
              <div className="flex justify-between text-sm font-medium text-ink-900">
                <span>Mensaje</span>
                <span>{cdrTarget.cdr.mensaje}</span>
              </div>
            </div>
            <div className="rounded-2xl border border-ink-900/10 p-3">
              <div className="flex justify-between text-nav text-ink-600">
                <span>Intentos de envío</span>
                <span className="tnum">{cdrTarget.intentosEnvio}</span>
              </div>
              <div className="flex justify-between text-nav text-ink-600">
                <span>Último envío</span>
                <span className="tnum">
                  {cdrTarget.ultimoEnvio ? fmtDateTime(cdrTarget.ultimoEnvio) : "—"}
                </span>
              </div>
              {cdrTarget.bajaResumenId && (
                <div className="flex justify-between text-nav text-ink-600">
                  <span>Resumen de baja</span>
                  <span className="tnum">{cdrTarget.bajaResumenId}</span>
                </div>
              )}
              {cdrTarget.mensajeSunat && (
                <div className="flex justify-between text-nav text-ink-600">
                  <span>Detalle</span>
                  <span className="text-right ml-3">{cdrTarget.mensajeSunat}</span>
                </div>
              )}
            </div>
            <p className="text-xs text-ink-400">
              Solo con CDR “aceptado” el comprobante tiene validez tributaria. El XML y la
              representación impresa con QR se guardan como respaldo (fase backend).
            </p>
          </div>
        </Modal>
      )}

      {modalOpen && (
        <Modal
          onClose={() => setModalOpen(false)}
          title={hasSession ? "Emitir comprobante pendiente" : `Emitir comprobante · ${nextNumber}`}
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={!canEmit || emitting} onClick={emit}>
                {emitting ? "Emitiendo." : "Emitir"}
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Field label="Tipo">
                <Select
                  value={form.receiptType}
                  onChange={(e) => {
                    const t = e.target.value as ReceiptType;
                    setForm({
                      ...form,
                      receiptType: t,
                      docType: t === "01" ? "6" : form.docType === "6" ? "" : form.docType,
                      docNumber: t === "01" ? form.docNumber : form.docType === "6" ? "" : form.docNumber,
                    });
                  }}
                >
                  <option value="03">Boleta de venta</option>
                  <option value="01">Factura</option>
                </Select>
              </Field>
            </div>
            <div>
              <Field label="Documento">
                <Select
                  value={form.docType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      docType: e.target.value as "1" | "6" | "",
                      docNumber: "",
                    })
                  }
                >
                  <option value="">Consumidor final</option>
                  <option value="1">DNI</option>
                  <option value="6">RUC</option>
                </Select>
              </Field>
            </div>
            {form.docType !== "" && (
              <div className="sm:col-span-2">
                <Field
                  label={form.docType === "1" ? "Número de DNI" : "Número de RUC"}
                  hint={
                    form.docNumber && !docOk
                      ? `Documento inválido: ${form.docType === "1" ? "8 dígitos" : "11 dígitos con dígito verificador SUNAT"}.`
                      : "Se valida antes de emitir."
                  }
                >
                  <TextInput
                    type="text"
                    inputMode="numeric"
                    value={form.docNumber}
                    onChange={(e) =>
                      setForm({ ...form, docNumber: e.target.value.replace(/\D/g, "") })
                    }
                    placeholder={form.docType === "1" ? "45678901" : "20123456789"}
                    className="tnum"
                  />
                </Field>
              </div>
            )}
            {hasSession ? (
              <div className="sm:col-span-2">
                <Field
                  label="Comanda cobrada sin comprobante"
                  hint="Solo aparecen comandas PAGADAS que aún no tienen boleta o factura activa."
                >
                  <Select value={ordenId} onChange={(e) => setOrdenId(e.target.value)}>
                    <option value="">Selecciona una comanda</option>
                    {pendingOrders.map((orden) => (
                      <option key={orden.id} value={orden.id}>
                        {orden.numero_orden} · {fmtMoney(Number(orden.total))}
                      </option>
                    ))}
                  </Select>
                </Field>
                {pendingOrders.length === 0 && (
                  <p className="text-xs text-ink-400 mt-1">
                    Todas las comandas cobradas ya tienen comprobante emitido.
                  </p>
                )}
              </div>
            ) : (
              <>
                <div>
                  <Field label="Cliente">
                    <TextInput
                      type="text"
                      value={form.customer}
                      onChange={(e) => setForm({ ...form, customer: e.target.value })}
                      placeholder="Ej. Mesa 4"
                    />
                  </Field>
                </div>
                <div>
                  <Field label="Total (S/)" hint="Incluye IGV 18%; se desglosa al emitir.">
                    <TextInput
                      type="number"
                      value={form.total}
                      onChange={(e) => setForm({ ...form, total: e.target.value })}
                      placeholder="0.00"
                      className="tnum"
                    />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Origen">
                    <TextInput
                      type="text"
                      value={form.source}
                      onChange={(e) => setForm({ ...form, source: e.target.value })}
                      placeholder="Ej. Orden #PD-1043"
                    />
                  </Field>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

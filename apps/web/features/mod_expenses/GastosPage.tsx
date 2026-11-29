"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CategoriaGasto, Gasto } from "@fogoneria/contracts/mod_expenses";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Select, TextInput } from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";
import { Toolbar } from "@/components/ui/Toolbar";
import { TableCard, THead, TH, TR, TD } from "@/components/ui/data-table";
import { useExpenses } from "@/features/mod_expenses/provider";
import { useSession } from "@/components/dashboard/providers/session";
import { useBranchScope } from "@/components/dashboard/hooks/use-branch-scope";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { expenseCategories, type Expense } from "@/lib/erp";
import { fmtMoney } from "@/lib/domain";
import { ModuleSummary } from "@/components/dashboard/summaries/ModuleSummary";
import { MiniBars } from "@/components/dashboard/summaries/charts";
import { gastosSummary } from "@/components/dashboard/summaries/summary-selectors";
import { gastosApi } from "./api";

const CATEGORY_TO_API: Record<string, CategoriaGasto> = {
  Insumos: "INSUMOS",
  Servicios: "SERVICIOS",
  Personal: "PERSONAL",
  Alquiler: "ALQUILER",
  Marketing: "MARKETING",
  Otros: "OTROS",
};

const API_TO_LABEL: Record<CategoriaGasto, string> = {
  INSUMOS: "Insumos",
  SERVICIOS: "Servicios",
  PERSONAL: "Personal",
  ALQUILER: "Alquiler",
  MARKETING: "Marketing",
  OTROS: "Otros",
};

function apiToUiExpense(g: Gasto, idx: number): Expense {
  return {
    id: idx + 1,
    date: new Date(g.createdAt).toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "short",
    }),
    category: API_TO_LABEL[g.categoria] ?? g.categoria,
    supplier: g.proveedor ? `${g.concepto} · ${g.proveedor}` : g.concepto,
    amount: fmtMoney(g.monto),
    status: g.estadoPago === "PAGADO" ? "Pagado" : "Pendiente",
  };
}

/** Gastos: egresos operativos conectados a la API real (con fallback demo sin sesión). */
export function GastosPage() {
  const { currentUser } = useSession();
  const { activeBranch, isGeneral } = useBranchScope();
  const { expenses: demoExpenses, setExpenses: setDemoExpenses } = useExpenses();
  const { notify } = useNotifications();
  const hasSession = Boolean(currentUser?.empresaId);

  const [apiExpenses, setApiExpenses] = useState<Gasto[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category: expenseCategories[0],
    supplier: "",
    amount: "",
    status: "Pendiente" as "Pagado" | "Pendiente",
  });

  const activeBranchId = activeBranch?.id;

  const loadExpenses = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSession) return;
      setLoading(true);
      setError(null);
      try {
        const res = await gastosApi.listar({
          ...(!isGeneral && activeBranchId ? { sucursalId: activeBranchId } : {}),
          limit: 100,
          signal,
        });
        if (!signal?.aborted) setApiExpenses(res.items);
      } catch (err) {
        if (!signal?.aborted) {
          setError(err instanceof Error ? err.message : "No se pudieron cargar los gastos.");
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [hasSession, isGeneral, activeBranchId],
  );

  useEffect(() => {
    if (!hasSession) return;
    const ctrl = new AbortController();
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde API */
    void loadExpenses(ctrl.signal);
    return () => ctrl.abort();
  }, [hasSession, loadExpenses]);

  const expenses = useMemo(
    () => (hasSession && apiExpenses ? apiExpenses.map((g, idx) => apiToUiExpense(g, idx)) : demoExpenses),
    [hasSession, apiExpenses, demoExpenses],
  );

  const summary = useMemo(() => gastosSummary(expenses), [expenses]);
  const total = useMemo(
    () =>
      hasSession && apiExpenses
        ? apiExpenses.reduce((s, g) => s + g.monto, 0)
        : demoExpenses.reduce((s, e) => s + (Number(e.amount.replace(/[^0-9.-]/g, "")) || 0), 0),
    [hasSession, apiExpenses, demoExpenses],
  );

  const save = async () => {
    const monto = Number(form.amount);
    if (!form.supplier.trim() || !monto || monto <= 0) return;
    if (hasSession) {
      setSaving(true);
      try {
        await gastosApi.crear({
          concepto: form.supplier.trim(),
          monto,
          categoria: CATEGORY_TO_API[form.category] ?? "OTROS",
          ...(!isGeneral && activeBranchId ? { sucursalId: activeBranchId } : {}),
        });
        notify("Gasto registrado", `${form.category} · ${form.supplier.trim()}`);
        setModalOpen(false);
        setForm({ category: expenseCategories[0], supplier: "", amount: "", status: "Pendiente" });
        await loadExpenses();
      } catch (err) {
        notify("No se pudo registrar el gasto", err instanceof Error ? err.message : "Error inesperado");
      } finally {
        setSaving(false);
      }
      return;
    }

    setDemoExpenses([
      {
        id: Date.now(),
        date: "Hoy",
        category: form.category,
        supplier: form.supplier.trim(),
        amount: fmtMoney(monto),
        status: form.status,
      },
      ...demoExpenses,
    ]);
    notify("Gasto registrado", `${form.category} · ${form.supplier}.`);
    setModalOpen(false);
    setForm({ category: expenseCategories[0], supplier: "", amount: "", status: "Pendiente" });
  };

  return (
    <div>
      {error && (
        <p className="mb-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <div id="gastos-resumen" className="scroll-mt-4">
        <ModuleSummary
          kpis={summary.kpis}
          chartTitle="Gastos por categoría"
          chartSubtitle="Distribución de egresos operativos"
          ariaLabel="Resumen de gastos"
        >
          <MiniBars data={summary.bars} label="Gastos por categoría" />
        </ModuleSummary>
      </div>

      <Toolbar
        left={
          <p className="text-sm text-ink-400">
            Total registrado:{" "}
            <strong className="text-ink-900 tnum">{fmtMoney(total)}</strong>
            {loading ? " · cargando…" : ""}
          </p>
        }
        right={
          <Button onClick={() => setModalOpen(true)}>+ Registrar gasto</Button>
        }
      />

      <div id="gastos-tabla" className="scroll-mt-4">
        <TableCard>
          <THead>
            <tr>
              <TH>Fecha</TH>
              <TH>Categoría</TH>
              <TH>Proveedor / Concepto</TH>
              <TH right>Monto</TH>
              <TH>Estado</TH>
            </tr>
          </THead>
          <tbody>
            {expenses.length === 0 ? (
              <TR>
                <TD colSpan={5} tone="muted">
                  Sin gastos registrados.
                </TD>
              </TR>
            ) : (
              expenses.map((e) => (
                <TR key={`${e.id}-${e.supplier}`}>
                  <TD tone="muted" nowrap>
                    <span className="text-nav">{e.date}</span>
                  </TD>
                  <TD nowrap>
                    <span className="inline-block whitespace-nowrap bg-primary/[0.05] px-2.5 py-1 rounded-md text-xs font-medium text-ink-600">
                      {e.category}
                    </span>
                  </TD>
                  <TD tone="strong">{e.supplier}</TD>
                  <TD tone="strong" right nowrap className="tnum">
                    {e.amount}
                  </TD>
                  <TD>
                    <Badge tone={e.status === "Pagado" ? "success" : "warning"} dot>
                      {e.status}
                    </Badge>
                  </TD>
                </TR>
              ))
            )}
          </tbody>
        </TableCard>
      </div>

      {modalOpen && (
        <Modal
          onClose={() => setModalOpen(false)}
          title="Registrar gasto"
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button
                disabled={saving || !form.supplier.trim() || !Number(form.amount)}
                onClick={() => void save()}
              >
                {saving ? "Guardando…" : "Guardar gasto"}
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Categoría">
              <Select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {expenseCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Monto (S/)">
              <TextInput
                type="number"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="120.00"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Proveedor / Concepto">
                <TextInput
                  type="text"
                  value={form.supplier}
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                  placeholder="Ej. Reposición de carbón de algarrobo"
                />
              </Field>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

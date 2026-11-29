"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChefHat, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Select, TextInput } from "@/components/ui/fields";
import { KpiCard } from "@/components/ui/KpiCard";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { Toolbar } from "@/components/ui/Toolbar";
import { TableCard, THead, TH, TR, TD } from "@/components/ui/data-table";
import { useBranchScope } from "@/components/dashboard/hooks/use-branch-scope";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { useSession } from "@/components/dashboard/providers/session";
import { useInventory } from "@/features/mod_inventory/provider";
import { fmtMoney } from "@/lib/domain";
import type { Ingredient } from "@/lib/erp";
import {
  inventarioApi,
  type InsumoStock,
  type RecetaPlatoApi,
} from "./api";

const stateTone = {
  Óptimo: "success",
  Bajo: "warning",
  Agotado: "danger",
} as const;

function apiEstadoLabel(estado: InsumoStock["estado"]): Ingredient["state"] {
  if (estado === "AGOTADO") return "Agotado";
  if (estado === "BAJO") return "Bajo";
  return "Óptimo";
}

type StockRow = {
  id: string;
  demoId?: number;
  name: string;
  unit: string;
  stock: number;
  min: number;
  state: Ingredient["state"];
  sucursal?: string;
  sucursalId?: string;
};

/**
 * Inventario · Stock y Escandallos.
 * Con sesión real consulta y persiste contra PostgreSQL (`/inventory/stock`,
 * `/inventory/items`, `/inventory/movements`, `/inventory/recipes`).
 */
export function InventoryPage({ onlyCritical = false }: { onlyCritical?: boolean } = {}) {
  const { hasSession, currentUser } = useSession();
  const { activeBranchId, branches } = useBranchScope();
  const { ingredients, setIngredients, movements, setMovements } = useInventory();
  const { notify } = useNotifications();

  const [tab, setTab] = useState<"stock" | "escandallos">(() => {
    try {
      if (typeof window === "undefined") return "stock";
      return new URLSearchParams(window.location.search).get("tab") === "escandallos"
        ? "escandallos"
        : "stock";
    } catch {
      return "stock";
    }
  });

  const [criticalOnly, setCriticalOnly] = useState(() => {
    if (onlyCritical) return true;
    try {
      if (typeof window === "undefined") return false;
      return new URLSearchParams(window.location.search).get("filtro") === "critico";
    } catch {
      return false;
    }
  });
  const [query, setQuery] = useState("");

  // Estado real de la API
  const [apiStock, setApiStock] = useState<InsumoStock[]>([]);
  const [apiRecipes, setApiRecipes] = useState<RecetaPlatoApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Modales
  const [adjusting, setAdjusting] = useState<StockRow | null>(null);
  const [movTipo, setMovTipo] = useState<"ENTRADA" | "MERMA" | "AJUSTE">("ENTRADA");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");

  const [newItemOpen, setNewItemOpen] = useState(false);
  const [itemForm, setItemForm] = useState({
    nombre: "",
    categoria: "Carnes",
    unidad: "kg",
    costoPromedio: "",
    stockInicial: "",
    stockMinimo: "",
  });

  const [editingRecipe, setEditingRecipe] = useState<RecetaPlatoApi | null>(null);
  const [recipeLines, setRecipeLines] = useState<{ insumoId: string; qty: string }[]>([]);

  const sucursalQuery =
    currentUser?.role === "admin" && activeBranchId && activeBranchId.length > 20
      ? activeBranchId
      : undefined;

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSession) return;
      setLoading(true);
      setApiError(null);
      try {
        const [stockRes, recipesRes] = await Promise.all([
          inventarioApi.stock({ sucursalId: sucursalQuery, signal }),
          inventarioApi.listarRecetas(signal),
        ]);
        setApiStock(stockRes.items);
        setApiRecipes(recipesRes.items);
      } catch (err) {
        if (signal?.aborted) return;
        setApiError(
          err instanceof Error ? err.message : "No se pudo cargar el inventario.",
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [hasSession, sucursalQuery],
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

  const branchNameOf = useCallback(
    (sucursalId: string) => {
      const found = branches?.find((b) => b.id === sucursalId);
      return found?.name ?? sucursalId.slice(0, 8);
    },
    [branches],
  );

  const rows: StockRow[] = useMemo(() => {
    if (hasSession) {
      return apiStock.map((item) => ({
        id: item.insumoId,
        name: item.nombre,
        unit: item.unidad,
        stock: item.cantidad,
        min: item.stockMinimo,
        state: apiEstadoLabel(item.estado),
        sucursal: branchNameOf(item.sucursalId),
        sucursalId: item.sucursalId,
      }));
    }
    return ingredients.map((i) => ({
      id: String(i.id),
      demoId: i.id,
      name: i.name,
      unit: i.unit,
      stock: i.stock,
      min: i.min,
      state: i.state,
    }));
  }, [hasSession, apiStock, ingredients, branchNameOf]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (criticalOnly && r.state === "Óptimo") return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.sucursal?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [rows, criticalOnly, query]);

  const optimos = rows.filter((r) => r.state === "Óptimo").length;
  const bajos = rows.filter((r) => r.state === "Bajo").length;
  const agotados = rows.filter((r) => r.state === "Agotado").length;
  const criticalCount = bajos + agotados;

  // Catálogo único de insumos para los selectores de receta
  const uniqueInsumos = useMemo(() => {
    const map = new Map<string, { id: string; name: string; unit: string }>();
    for (const r of rows) {
      if (!map.has(r.id)) map.set(r.id, { id: r.id, name: r.name, unit: r.unit });
    }
    return [...map.values()];
  }, [rows]);

  const applyAdjust = async () => {
    if (!adjusting || !qty) return;
    const numericQty = Number(qty);
    if (Number.isNaN(numericQty)) return;

    if (!hasSession) {
      if (adjusting.demoId != null) {
        const nextStock = Math.max(
          0,
          movTipo === "MERMA"
            ? adjusting.stock - Math.abs(numericQty)
            : movTipo === "AJUSTE"
              ? numericQty
              : adjusting.stock + Math.abs(numericQty),
        );
        const nextState: Ingredient["state"] =
          nextStock === 0 ? "Agotado" : nextStock < adjusting.min ? "Bajo" : "Óptimo";
        setIngredients(
          ingredients.map((ing) =>
            ing.id === adjusting.demoId ? { ...ing, stock: nextStock, state: nextState } : ing,
          ),
        );
        setMovements([
          {
            id: Date.now(),
            datetime: "Ahora",
            type: movTipo === "ENTRADA" ? "Entrada" : "Ajuste",
            ingredient: adjusting.name,
            qty: `${movTipo === "MERMA" ? "-" : "+"}${Math.abs(numericQty)} ${adjusting.unit}`,
            reason: reason.trim() || "Ajuste manual",
          },
          ...movements,
        ]);
        notify("Stock actualizado", `${adjusting.name} · ${nextStock} ${adjusting.unit}.`);
      }
      setAdjusting(null);
      setQty("");
      setReason("");
      return;
    }

    setBusy(true);
    try {
      await inventarioApi.registrarMovimiento({
        insumoId: adjusting.id,
        tipo: movTipo,
        cantidad: Math.abs(numericQty),
        motivo: reason.trim() || (movTipo === "ENTRADA" ? "Ingreso de mercadería" : "Ajuste manual"),
        ...(adjusting.sucursalId
          ? { sucursalId: adjusting.sucursalId }
          : sucursalQuery
            ? { sucursalId: sucursalQuery }
            : {}),
      });
      notify("Stock actualizado", `${adjusting.name} · ${movTipo.toLowerCase()} registrada en Kardex.`);
      setAdjusting(null);
      setQty("");
      setReason("");
      await refresh();
    } catch (err) {
      notify(
        "No se pudo ajustar el stock",
        err instanceof Error ? err.message : "Revisa los datos e intenta nuevamente.",
      );
    } finally {
      setBusy(false);
    }
  };

  const createItem = async () => {
    if (!itemForm.nombre.trim() || !itemForm.unidad.trim()) return;
    if (hasSession && !sucursalQuery) {
      notify(
        "Selecciona una sucursal",
        "El alta de insumos necesita una sucursal concreta, no la vista consolidada.",
      );
      return;
    }
    setBusy(true);
    try {
      await inventarioApi.crearInsumo({
        nombre: itemForm.nombre.trim(),
        categoria: itemForm.categoria.trim() || "General",
        unidad: itemForm.unidad.trim(),
        ...(itemForm.costoPromedio ? { costoPromedio: Number(itemForm.costoPromedio) } : {}),
        ...(itemForm.stockInicial ? { stockInicial: Number(itemForm.stockInicial) } : {}),
        ...(itemForm.stockMinimo ? { stockMinimo: Number(itemForm.stockMinimo) } : {}),
        ...(sucursalQuery ? { sucursalId: sucursalQuery } : {}),
      });
      notify("Insumo creado", `"${itemForm.nombre.trim()}" ya figura en tu inventario.`);
      setNewItemOpen(false);
      setItemForm({
        nombre: "",
        categoria: "Carnes",
        unidad: "kg",
        costoPromedio: "",
        stockInicial: "",
        stockMinimo: "",
      });
      await refresh();
    } catch (err) {
      notify(
        "No se pudo crear el insumo",
        err instanceof Error ? err.message : "Intenta nuevamente.",
      );
    } finally {
      setBusy(false);
    }
  };

  const openRecipeModal = (recipe: RecetaPlatoApi) => {
    setEditingRecipe(recipe);
    setRecipeLines(
      recipe.lineas.map((l) => ({
        insumoId: l.insumoId,
        qty: String(l.cantidadPorPlato),
      })),
    );
  };

  const saveRecipe = async () => {
    if (!editingRecipe) return;
    setBusy(true);
    try {
      const lineas = recipeLines
        .filter((l) => l.insumoId && Number(l.qty) > 0)
        .map((l) => {
          const info = uniqueInsumos.find((i) => i.id === l.insumoId);
          return {
            insumoId: l.insumoId,
            cantidadPorPlato: Number(l.qty),
            ...(info ? { unidad: info.unit } : {}),
          };
        });
      const res = await inventarioApi.guardarReceta(editingRecipe.platoId, lineas);
      notify(
        "Escandallo guardado",
        `${editingRecipe.nombre} · ${res.insumos} insumo(s) · costo ${fmtMoney(res.costoReal)}.`,
      );
      setEditingRecipe(null);
      await refresh();
    } catch (err) {
      notify(
        "No se pudo guardar el escandallo",
        err instanceof Error ? err.message : "Intenta nuevamente.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard label="Insumos" value={String(rows.length)} hint="en stock de sucursal" />
        <KpiCard label="Óptimos" value={String(optimos)} hint="sobre mínimo" />
        <KpiCard label="Stock bajo" value={String(bajos)} hint="por reponer" />
        <KpiCard
          label="Agotados"
          value={String(agotados)}
          hint={agotados > 0 ? "acción inmediata" : "sin quiebres"}
        />
      </div>

      <div className="mb-5">
        <Tabs
          options={[
            { id: "stock", label: "Stock por sucursal" },
            { id: "escandallos", label: "Escandallos (Recetas)" },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {apiError && (
        <Card className="mb-4">
          <p className="text-sm text-danger" role="alert">
            {apiError}
          </p>
        </Card>
      )}

      {tab === "stock" && (
        <>
          <Toolbar
            left={
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <TextInput
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar insumo"
                  aria-label="Buscar insumo"
                  className="w-full sm:w-64"
                />
                <button
                  type="button"
                  onClick={() => setCriticalOnly((v) => !v)}
                  className={`px-4 h-10 rounded-full text-nav font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    criticalOnly
                      ? "bg-primary text-white border-primary"
                      : "bg-surface text-ink-600 border-ink-900/15 hover:border-primary/40"
                  }`}
                >
                  {criticalOnly
                    ? `Solo críticos (${criticalCount}) ×`
                    : `Filtrar críticos (${criticalCount})`}
                </button>
                <span className="text-xs text-ink-400 whitespace-nowrap">
                  {loading ? "Cargando…" : `${visibleRows.length} de ${rows.length} insumos`}
                </span>
              </div>
            }
            right={
              hasSession ? (
                <Button onClick={() => setNewItemOpen(true)}>
                  <Plus size={15} className="mr-1.5" />
                  Nuevo insumo
                </Button>
              ) : undefined
            }
          />

          {visibleRows.length === 0 ? (
            <Card>
              <p className="text-sm text-ink-400">
                {criticalOnly
                  ? "No hay insumos en estado crítico. Todo el stock está en nivel óptimo."
                  : "Sin insumos registrados para esta sucursal."}
              </p>
            </Card>
          ) : (
            <TableCard>
              <THead>
                <tr>
                  <TH>Insumo</TH>
                  {hasSession && !sucursalQuery && <TH>Sucursal</TH>}
                  <TH>Stock actual</TH>
                  <TH>Stock mínimo</TH>
                  <TH>Estado</TH>
                  <TH right>Acción</TH>
                </tr>
              </THead>
              <tbody>
                {visibleRows.map((i) => (
                  <TR key={`${i.id}-${i.sucursal ?? "local"}`}>
                    <TD tone="strong">{i.name}</TD>
                    {hasSession && !sucursalQuery && <TD tone="muted">{i.sucursal ?? "—"}</TD>}
                    <TD tone="strong" nowrap className="tnum">
                      {i.stock} {i.unit}
                    </TD>
                    <TD tone="muted" nowrap className="tnum">
                      {i.min} {i.unit}
                    </TD>
                    <TD>
                      <Badge tone={stateTone[i.state]} dot>
                        {i.state}
                      </Badge>
                    </TD>
                    <TD right nowrap>
                      <button
                        type="button"
                        onClick={() => {
                          setAdjusting(i);
                          setMovTipo("ENTRADA");
                          setQty("");
                          setReason("");
                        }}
                        className="text-ink-500 hover:text-primary font-medium text-nav cursor-pointer"
                      >
                        Ajustar
                      </button>
                    </TD>
                  </TR>
                ))}
              </tbody>
            </TableCard>
          )}
        </>
      )}

      {tab === "escandallos" && (
        <div>
          <p className="text-sm text-ink-500 mb-4">
            Cada vez que una comanda se marca como <strong>Entregada</strong>, el sistema descuenta
            automáticamente los insumos configurados en la receta de cada plato (incluyendo combos).
          </p>

          {!hasSession ? (
            <Card>
              <p className="text-sm text-ink-400">
                Inicia sesión con tu cuenta de restaurante para configurar recetas reales en base de
                datos.
              </p>
            </Card>
          ) : apiRecipes.length === 0 ? (
            <Card>
              <p className="text-sm text-ink-400">
                {loading ? "Cargando platos y recetas…" : "No hay platos activos en el catálogo."}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {apiRecipes.map((rec) => (
                <Card key={rec.platoId} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-ink-900">{rec.nombre}</h3>
                        <p className="text-xs text-ink-400">
                          {rec.sku ?? "Sin SKU"} · Costo receta:{" "}
                          <strong className="text-ink-700 tnum">{fmtMoney(rec.costoReal)}</strong>
                        </p>
                      </div>
                      <Badge tone={rec.lineas.length > 0 ? "success" : "warning"} dot>
                        {rec.lineas.length > 0
                          ? `${rec.lineas.length} insumo(s)`
                          : "Sin escandallo"}
                      </Badge>
                    </div>
                    {rec.lineas.length > 0 ? (
                      <ul className="mt-3 space-y-1.5 border-t border-ink-900/10 pt-2.5">
                        {rec.lineas.map((l) => (
                          <li
                            key={l.insumoId}
                            className="flex items-center justify-between text-xs text-ink-600"
                          >
                            <span>{l.insumo}</span>
                            <span className="font-medium text-ink-900 tnum">
                              {l.cantidadPorPlato} {l.unidad}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-xs text-ink-400 border-t border-ink-900/10 pt-2.5">
                        Este plato aún no descuenta insumos al entregarse.
                      </p>
                    )}
                  </div>
                  <div className="flex justify-end pt-1">
                    <Button variant="secondary" onClick={() => openRecipeModal(rec)}>
                      <ChefHat size={14} className="mr-1.5" />
                      Editar escandallo
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {adjusting && (
        <Modal
          onClose={() => setAdjusting(null)}
          title={`Movimiento de stock · ${adjusting.name}`}
          footer={
            <>
              <Button variant="ghost" onClick={() => setAdjusting(null)}>
                Cancelar
              </Button>
              <Button disabled={!qty || busy} onClick={() => void applyAdjust()}>
                {busy ? "Guardando…" : "Aplicar"}
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-4">
            <p className="text-sm text-ink-600">
              Stock actual:{" "}
              <strong className="text-ink-900 tnum">
                {adjusting.stock} {adjusting.unit}
              </strong>
            </p>
            <Field label="Tipo de movimiento">
              <Select
                value={movTipo}
                onChange={(e) => setMovTipo(e.target.value as "ENTRADA" | "MERMA" | "AJUSTE")}
              >
                <option value="ENTRADA">Entrada (compra / reposición)</option>
                <option value="MERMA">Merma / desperdicio (resta)</option>
                <option value="AJUSTE">Ajuste de conteo (fija stock exacto)</option>
              </Select>
            </Field>
            <Field
              label={
                movTipo === "AJUSTE"
                  ? `Nuevo stock exacto (${adjusting.unit})`
                  : `Cantidad (${adjusting.unit})`
              }
              hint={
                movTipo === "ENTRADA"
                  ? "Se sumará al stock actual."
                  : movTipo === "MERMA"
                    ? "Se descontará del stock actual."
                    : "Reemplazará el stock actual por el conteo físico."
              }
            >
              <TextInput
                type="number"
                min="0"
                step="0.1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="10"
                className="tnum"
              />
            </Field>
            <Field label="Motivo">
              <TextInput
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ej. Compra a proveedor / conteo de cierre"
              />
            </Field>
          </div>
        </Modal>
      )}

      {newItemOpen && (
        <Modal
          onClose={() => setNewItemOpen(false)}
          title="Nuevo insumo"
          footer={
            <>
              <Button variant="ghost" onClick={() => setNewItemOpen(false)}>
                Cancelar
              </Button>
              <Button
                disabled={!itemForm.nombre.trim() || !itemForm.unidad.trim() || busy}
                onClick={() => void createItem()}
              >
                {busy ? "Creando…" : "Crear insumo"}
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <Field label="Nombre del insumo">
                <TextInput
                  type="text"
                  value={itemForm.nombre}
                  onChange={(e) => setItemForm({ ...itemForm, nombre: e.target.value })}
                  placeholder="Ej. Pechuga de pollo"
                />
              </Field>
            </div>
            <Field label="Categoría">
              <Select
                value={itemForm.categoria}
                onChange={(e) => setItemForm({ ...itemForm, categoria: e.target.value })}
              >
                <option value="Carnes">Carnes</option>
                <option value="Aves">Aves</option>
                <option value="Verduras">Verduras</option>
                <option value="Bebidas">Bebidas</option>
                <option value="Abarrotes">Abarrotes</option>
                <option value="Lácteos">Lácteos</option>
                <option value="Combustible">Combustible</option>
                <option value="General">General</option>
              </Select>
            </Field>
            <Field label="Unidad de medida">
              <Select
                value={itemForm.unidad}
                onChange={(e) => setItemForm({ ...itemForm, unidad: e.target.value })}
              >
                <option value="kg">Kilogramo (kg)</option>
                <option value="lt">Litro (lt)</option>
                <option value="und">Unidad (und)</option>
                <option value="g">Gramo (g)</option>
                <option value="ml">Mililitro (ml)</option>
              </Select>
            </Field>
            <Field label="Stock inicial">
              <TextInput
                type="number"
                min="0"
                step="0.5"
                value={itemForm.stockInicial}
                onChange={(e) => setItemForm({ ...itemForm, stockInicial: e.target.value })}
                placeholder="10"
                className="tnum"
              />
            </Field>
            <Field label="Stock mínimo (alerta)">
              <TextInput
                type="number"
                min="0"
                step="0.5"
                value={itemForm.stockMinimo}
                onChange={(e) => setItemForm({ ...itemForm, stockMinimo: e.target.value })}
                placeholder="3"
                className="tnum"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Costo promedio (S/ por unidad, opcional)">
                <TextInput
                  type="number"
                  min="0"
                  step="0.5"
                  value={itemForm.costoPromedio}
                  onChange={(e) => setItemForm({ ...itemForm, costoPromedio: e.target.value })}
                  placeholder="0.00"
                  className="tnum"
                />
              </Field>
            </div>
          </div>
        </Modal>
      )}

      {editingRecipe && (
        <Modal
          onClose={() => setEditingRecipe(null)}
          title={`Escandallo · ${editingRecipe.nombre}`}
          footer={
            <>
              <Button variant="ghost" onClick={() => setEditingRecipe(null)}>
                Cancelar
              </Button>
              <Button disabled={busy} onClick={() => void saveRecipe()}>
                {busy ? "Guardando…" : "Guardar ficha"}
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="text-xs text-ink-400">
              Insumos que se descontarán del stock cada vez que se entregue una unidad de{" "}
              <strong className="text-ink-700">{editingRecipe.nombre}</strong>.
            </p>
            {recipeLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_100px_auto] gap-2 items-center">
                <Select
                  value={line.insumoId}
                  onChange={(e) => {
                    const next = [...recipeLines];
                    next[idx] = { ...line, insumoId: e.target.value };
                    setRecipeLines(next);
                  }}
                >
                  {uniqueInsumos.map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.name} ({ins.unit})
                    </option>
                  ))}
                </Select>
                <TextInput
                  type="number"
                  min="0.001"
                  step="0.05"
                  value={line.qty}
                  onChange={(e) => {
                    const next = [...recipeLines];
                    next[idx] = { ...line, qty: e.target.value };
                    setRecipeLines(next);
                  }}
                  placeholder="0.25"
                  className="tnum"
                />
                <button
                  type="button"
                  onClick={() => setRecipeLines(recipeLines.filter((_, i) => i !== idx))}
                  aria-label="Quitar ingrediente"
                  className="p-2 text-ink-400 hover:text-danger cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {uniqueInsumos.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setRecipeLines([
                    ...recipeLines,
                    { insumoId: uniqueInsumos[0].id, qty: "0.2" },
                  ])
                }
                className="text-nav font-medium text-primary hover:underline cursor-pointer"
              >
                + Añadir ingrediente
              </button>
            ) : (
              <p className="text-xs text-ink-400">
                Primero crea al menos un insumo en la pestaña Stock por sucursal.
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

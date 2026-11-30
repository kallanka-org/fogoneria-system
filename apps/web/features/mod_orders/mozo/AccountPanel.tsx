"use client";

import { useState } from "react";
import { createClient } from "@fogoneria/sdk";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Select, TextInput } from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";
import { Toolbar } from "@/components/ui/Toolbar";
import { useLiveData } from "@/components/dashboard/providers/live";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { useSession } from "@/components/dashboard/providers/session";
import { useWorkspaceActions } from "@/components/dashboard/providers/workspace-actions";
import { useAccounts } from "@/features/mod_orders/provider";
import { AddItemModal } from "./AddItemModal";
import { useNow } from "@/lib/use-now";
import {
  accountTotals,
  elapsedLabel,
  fmtMoney,
  isValidDni,
  isValidRuc,
  itemLineTotal,
  nowIso,
  type PaymentMethod,
  type TableAccount,
} from "@/lib/domain";
import { canAnnulAccount, canCheckout, canCreateOrder, canOpenAccount } from "@/lib/permissions";
import * as ordersApi from "@/lib/orders-api";

const bffClient = createClient({ baseUrl: "/api/backend" });
const TIP_PRESETS = [0, 5, 10, 15] as const;

type ApiMetodo = "EFECTIVO" | "YAPE" | "TARJETA" | "TRANSFERENCIA";
const metodoToDemo: Record<ApiMetodo, PaymentMethod> = {
  EFECTIVO: "Efectivo",
  YAPE: "Yape",
  TARJETA: "Tarjeta",
  TRANSFERENCIA: "Transferencia",
};

/** Panel de una cuenta abierta: líneas, envío a cocina y totales. */
export function AccountPanel({ account, onBack }: { account: TableAccount; onBack: () => void }) {
  const { currentUser } = useSession();
  const { notify } = useNotifications();
  const { orders, tables, refreshOrders, refreshTables } = useLiveData();
  const { setAccounts } = useAccounts();
  const {
    updateAccountItem,
    removeAccountItem,
    addAccountItems,
    sendToKitchen,
    annulAccount,
    checkoutAccount,
  } = useWorkspaceActions();
  useNow(30000);
  const role = currentUser?.role;
  const hasSession = Boolean(currentUser?.empresaId);
  const [adding, setAdding] = useState(false);
  const [pendingSend, setPendingSend] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [pendingAnnul, setPendingAnnul] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [charging, setCharging] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [chargeForm, setChargeForm] = useState({
    metodo: "EFECTIVO" as ApiMetodo,
    propina: "0",
    tipoComprobante: "BOLETA" as "BOLETA" | "FACTURA" | "NINGUNO",
    clienteDoc: "",
  });

  const unsent = account.items.filter((i) => !i.sent);
  const totals = accountTotals(account);
  const canEdit = canOpenAccount(role) && account.status === "abierta";
  const canSend = canCreateOrder(role) && account.status === "abierta";

  /**
   * La comanda se crea en la API (AYCDS-25): el diálogo se cierra antes de
   * esperar la respuesta y el panel muestra el envío en curso o el error.
   */
  const send = () => {
    setPendingSend(false);
    setSendError(null);
    setSending(true);
    void sendToKitchen(account.id)
      .then((order) => {
        if (order) notify("Comanda enviada", `${order.id} · ${account.label}`);
      })
      .catch((error: unknown) => {
        setSendError(
          error instanceof Error ? error.message : "No se pudo enviar la comanda.",
        );
      })
      .finally(() => setSending(false));
  };

  const tipNum = Math.max(0, Number(chargeForm.propina) || 0);
  const chargeDocOk =
    chargeForm.tipoComprobante === "NINGUNO" ||
    (chargeForm.tipoComprobante === "BOLETA"
      ? chargeForm.clienteDoc === "" || isValidDni(chargeForm.clienteDoc)
      : isValidRuc(chargeForm.clienteDoc));

  const confirmCheckout = async () => {
    if (!chargeDocOk || charging) return;
    setChargeError(null);

    if (!hasSession) {
      const receipt = checkoutAccount({
        accountId: account.id,
        payments: [{ method: metodoToDemo[chargeForm.metodo], amount: totals.total + tipNum }],
        tip: tipNum,
        couponCode: null,
        customerId: null,
        receiptType: chargeForm.tipoComprobante === "FACTURA" ? "01" : "03",
        docType:
          chargeForm.tipoComprobante === "FACTURA"
            ? "6"
            : chargeForm.clienteDoc
              ? "1"
              : "",
        docNumber: chargeForm.clienteDoc,
      });
      if (!receipt) {
        annulAccount(account.id, "Cierre directo desde salón");
      }
      notify(
        "Cuenta cobrada",
        `${account.label}${tipNum > 0 ? ` · propina ${fmtMoney(tipNum)} para ${account.waiter}` : ""} · mesa liberada`,
      );
      setCheckoutOpen(false);
      onBack();
      return;
    }

    // Flujo real con API: cobra en Caja (`POST /cash/charges`) con propina ligada
    // al mesero de la orden y emite comprobante (`POST /receipts`) si corresponde.
    setCharging(true);
    try {
      const resolvedTableApiId =
        account.tableApiId ??
        tables.find(
          (t) =>
            (account.tableId != null && t.id === account.tableId) ||
            t.label.toLowerCase() === account.label.toLowerCase(),
        )?.apiId ??
        null;

      const orderIds = new Set<string>(account.orderApiIds ?? []);
      for (const ord of orders) {
        if (!ord.apiId) continue;
        const matches =
          account.orderApiIds?.includes(ord.apiId) ||
          ord.accountId === account.id ||
          (resolvedTableApiId != null && ord.mesaApiId === resolvedTableApiId) ||
          (account.tableId != null && ord.tableId === account.tableId);
        if (matches && ord.status !== "anulado") orderIds.add(ord.apiId);
      }

      if (resolvedTableApiId) {
        try {
          const tableOrders = await ordersApi.listOrders({ mesaId: resolvedTableApiId });
          for (const it of tableOrders.items) {
            if (it.estado !== "PAGADA" && it.estado !== "CERRADA" && it.estado !== "ANULADA") {
              orderIds.add(it.id);
            }
          }
        } catch {
          // Si falla la consulta auxiliar por mesa, continuamos con los IDs conocidos.
        }
      }

      if (orderIds.size === 0) {
        annulAccount(account.id, "Cierre sin comandas enviadas");
        notify("Mesa liberada", `${account.label} cerrada sin consumo enviado a cocina.`);
        setCheckoutOpen(false);
        onBack();
        return;
      }

      const issuedSeries: string[] = [];
      let tipApplied = false;
      let chargedAny = false;

      // Primero valida que todas las comandas a cobrar estén ENTREGADO: cobrar
      // una comanda en cocina adelantaría el KDS y dispararía el kardex de una
      // entrega que no ocurrió. El estado lo mueve cocina/mesero, no el cobro.
      const pendientes: string[] = [];
      const noEntregadas: string[] = [];

      for (const orderId of orderIds) {
        let apiOrder: ordersApi.ApiOrder;
        try {
          apiOrder = await ordersApi.getOrder(orderId);
        } catch (lookupErr) {
          const msg = lookupErr instanceof Error ? lookupErr.message : "";
          // Si el ID provenía de una sesión/seed anterior y ya no existe en BD, lo omitimos.
          if (/no encontrada|404|not found/i.test(msg)) continue;
          throw lookupErr;
        }
        if (
          apiOrder.estado === "PAGADA" ||
          apiOrder.estado === "CERRADA" ||
          apiOrder.estado === "ANULADA"
        ) {
          continue;
        }
        if (apiOrder.estado !== "ENTREGADO") {
          noEntregadas.push(apiOrder.numero_orden || orderId);
          continue;
        }
        pendientes.push(orderId);
      }

      if (noEntregadas.length > 0) {
        setChargeError(
          `Marca como entregadas las comandas ${noEntregadas.join(", ")} antes de cobrar.`,
        );
        return;
      }

      for (const orderId of pendientes) {
        const propinaParaOrden = !tipApplied && tipNum > 0 ? tipNum : undefined;
        await bffClient.post("/cash/charges", {
          ordenId: orderId,
          metodo: chargeForm.metodo,
          ...(propinaParaOrden !== undefined ? { propina: propinaParaOrden } : {}),
        });
        tipApplied = true;
        chargedAny = true;

        if (chargeForm.tipoComprobante !== "NINGUNO") {
          try {
            const res = await bffClient.post<{ comprobante: { serie_numero: string } }>(
              "/receipts",
              {
                ordenId: orderId,
                tipo: chargeForm.tipoComprobante,
                ...(chargeForm.clienteDoc.trim()
                  ? { clienteRef: chargeForm.clienteDoc.trim() }
                  : {}),
              },
            );
            issuedSeries.push(res.comprobante.serie_numero);
          } catch (receiptErr) {
            notify(
              "Cobro registrado, comprobante pendiente",
              receiptErr instanceof Error
                ? receiptErr.message
                : "Puedes emitir el comprobante desde el módulo Comprobantes.",
            );
          }
        }
      }

      setAccounts((prev) =>
        prev.map((a) =>
          a.id === account.id ? { ...a, status: "cobrada", closedAt: nowIso() } : a,
        ),
      );
      await Promise.all([refreshOrders(), refreshTables()]);
      notify(
        !chargedAny
          ? "Cuenta local cerrada"
          : issuedSeries.length > 0
            ? "Cuenta cobrada y facturada"
            : "Cuenta cobrada en Caja",
        !chargedAny
          ? `${account.label} liberada (las comandas antiguas ya no estaban activas en el servidor).`
          : `${account.label}${issuedSeries.length > 0 ? ` · ${issuedSeries.join(", ")}` : ""}${tipNum > 0 ? ` · propina ${fmtMoney(tipNum)} para ${account.waiter}` : ""}`,
      );
      setCheckoutOpen(false);
      onBack();
    } catch (error) {
      setChargeError(
        error instanceof Error
          ? error.message
          : "No se pudo cobrar la cuenta. Verifica que el turno de caja esté abierto.",
      );
    } finally {
      setCharging(false);
    }
  };

  return (
    <div>
      <Toolbar
        left={
          <div className="flex items-center gap-3">
            <Button variant="ghost" onClick={onBack} className="px-3">
              ← Cuentas
            </Button>
            <div>
              <h3 className="text-sm font-medium text-ink-900">{account.label}</h3>
              <p className="text-xs text-ink-400">
                {account.customer || "Sin nombre"} · mesero {account.waiter} · abierta{" "}
                {elapsedLabel(account.openedAt)}
              </p>
            </div>
          </div>
        }
        right={
          canEdit ? (
            <div className="flex gap-2">
              {canAnnulAccount(role) && (
                <Button variant="secondary" onClick={() => setPendingAnnul(true)}>
                  Anular cuenta
                </Button>
              )}
              {canCheckout(role) && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setChargeError(null);
                    setCheckoutOpen(true);
                  }}
                >
                  Cobrar y liberar mesa
                </Button>
              )}
              <Button onClick={() => setAdding(true)}>+ Agregar plato</Button>
            </div>
          ) : undefined
        }
      />

      {account.status !== "abierta" && (
        <p className="text-xs text-ink-400 mb-4">
          Cuenta {account.status}
          {account.motivoAnulacion ? ` · ${account.motivoAnulacion}` : ""}. Vista de lectura.
        </p>
      )}
      {!canEdit && account.status === "abierta" && (
        <p className="text-xs text-ink-400 mb-4">
          Vista de lectura: el mesero edita la cuenta y la sucursal cobra en Caja.
        </p>
      )}

      {account.items.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-400">
            Sin platos todavía. Agrega el primer pedido del comensal.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-2 mb-4">
          {account.items.map((item) => (
            <Card key={item.id} as="article">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-900">
                    {item.name}
                    <span className="text-ink-400 font-normal"> · {fmtMoney(item.unitPrice)} c/u</span>
                  </p>
                  {item.modifiers.length > 0 && (
                    <p className="text-xs text-ink-600 mt-0.5">
                      {item.modifiers.map((m) => m.name + (m.extra > 0 ? ` +${fmtMoney(m.extra)}` : "")).join(" · ")}
                    </p>
                  )}
                  {item.notes && <p className="text-xs text-ink-400 mt-0.5">“{item.notes}”</p>}
                  <p className="text-xs text-ink-400 mt-0.5">
                    {item.sent ? "Enviado a cocina" : "Pendiente de enviar"}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="secondary"
                        className="w-8 h-8 px-0 min-h-0"
                        onClick={() => updateAccountItem(account.id, item.id, Math.max(1, item.qty - 1))}
                        aria-label={`Restar ${item.name}`}
                      >
                        −
                      </Button>
                      <span className="w-6 text-center text-sm font-medium tnum">{item.qty}</span>
                      <Button
                        variant="secondary"
                        className="w-8 h-8 px-0 min-h-0"
                        onClick={() => updateAccountItem(account.id, item.id, item.qty + 1)}
                        aria-label={`Sumar ${item.name}`}
                      >
                        +
                      </Button>
                    </div>
                  )}
                  <span className="text-sm font-medium text-ink-900 tnum w-16 text-right">
                    {fmtMoney(itemLineTotal(item))}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setPendingRemove(item.id)}
                      className="text-ink-400 hover:text-persimmon-600 text-sm px-1 cursor-pointer"
                      aria-label={`Quitar ${item.name}`}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-ink-400">
              {account.items.length} línea(s) · subtotal {fmtMoney(totals.subtotal)}
              {totals.discount > 0 && ` · descuento ${fmtMoney(totals.discount)}`}
            </p>
            <p className="text-lg font-medium text-ink-900 tnum">{fmtMoney(totals.total)}</p>
          </div>
          {canSend && (
            <Button
              disabled={unsent.length === 0 || sending}
              onClick={() => setPendingSend(true)}
            >
              {sending
                ? "Enviando…"
                : `Enviar a cocina${unsent.length > 0 ? ` (${unsent.length})` : ""}`}
            </Button>
          )}
        </div>
        {sendError && (
          <p className="text-xs text-persimmon-600 mt-2" role="alert">
            {sendError}
          </p>
        )}
        {!canSend && account.status === "abierta" && (
          <p className="text-xs text-ink-400 mt-2">
            El cobro se realiza en Caja, con el turno de caja abierto.
          </p>
        )}
      </Card>

      {adding && (
        <AddItemModal
          onAdd={(item) => addAccountItems(account.id, [item])}
          onClose={() => setAdding(false)}
        />
      )}
      <ConfirmDialog
        open={pendingSend}
        title="Enviar a cocina"
        message={`¿Enviar ${unsent.length} plato(s) a cocina por ${fmtMoney(
          unsent.reduce((s, i) => s + itemLineTotal(i), 0),
        )}?`}
        confirmLabel="Enviar"
        onConfirm={send}
        onCancel={() => setPendingSend(false)}
      />
      <ConfirmDialog
        open={pendingRemove !== null}
        title="Quitar plato"
        message="¿Quitar esta línea de la cuenta? Si ya fue a cocina, coordina la anulación con cocina."
        confirmLabel="Quitar"
        danger
        onConfirm={() => {
          if (pendingRemove) removeAccountItem(account.id, pendingRemove);
          setPendingRemove(null);
        }}
        onCancel={() => setPendingRemove(null)}
      />
      <ConfirmDialog
        open={pendingAnnul}
        title="Confirmar anulación de cuenta"
        message={`¿Seguro que deseas eliminar y anular la cuenta ${account.label}? La mesa se liberará inmediatamente y esta acción no se puede deshacer.`}
        confirmLabel="Sí, anular cuenta"
        danger
        onConfirm={() => {
          annulAccount(account.id, "Anulada desde el panel");
          notify("Cuenta anulada", `${account.label} · mesa liberada`);
          setPendingAnnul(false);
          onBack();
        }}
        onCancel={() => setPendingAnnul(false)}
      />
      {checkoutOpen && (
        <Modal
          onClose={() => {
            if (!charging) setCheckoutOpen(false);
          }}
          title={`Cobrar cuenta · ${account.label}`}
          footer={
            <>
              <Button variant="ghost" disabled={charging} onClick={() => setCheckoutOpen(false)}>
                Cancelar
              </Button>
              <Button
                disabled={charging || !chargeDocOk}
                onClick={() => void confirmCheckout()}
              >
                {charging
                  ? "Procesando…"
                  : `Cobrar ${fmtMoney(totals.total + tipNum)}`}
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-2xl border border-ink-900/10 p-3 space-y-1">
              <div className="flex justify-between text-nav text-ink-600">
                <span>Consumo de la cuenta</span>
                <span className="tnum">{fmtMoney(totals.total)}</span>
              </div>
              {tipNum > 0 && (
                <div className="flex justify-between text-nav text-emerald-700 dark:text-emerald-300">
                  <span>Propina para {account.waiter}</span>
                  <span className="tnum">+{fmtMoney(tipNum)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-semibold text-ink-900 pt-1 border-t border-ink-900/10">
                <span>Total a cobrar</span>
                <span className="tnum">{fmtMoney(totals.total + tipNum)}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Método de pago">
                <Select
                  value={chargeForm.metodo}
                  onChange={(e) =>
                    setChargeForm({ ...chargeForm, metodo: e.target.value as ApiMetodo })
                  }
                >
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="YAPE">Yape</option>
                  <option value="TARJETA">Tarjeta</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                </Select>
              </Field>
              <Field label="Comprobante de pago">
                <Select
                  value={chargeForm.tipoComprobante}
                  onChange={(e) =>
                    setChargeForm({
                      ...chargeForm,
                      tipoComprobante: e.target.value as "BOLETA" | "FACTURA" | "NINGUNO",
                      clienteDoc: "",
                    })
                  }
                >
                  <option value="BOLETA">Boleta de venta</option>
                  <option value="FACTURA">Factura (requiere RUC)</option>
                  <option value="NINGUNO">Solo cobrar (emitir después)</option>
                </Select>
              </Field>
            </div>

            <div>
              <Field
                label={`Propina para ${account.waiter} (opcional)`}
                hint="Quedará registrada en Caja a nombre del trabajador."
              >
                <div className="flex flex-wrap gap-2 mb-2">
                  {TIP_PRESETS.map((preset) => {
                    const active = tipNum === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setChargeForm({ ...chargeForm, propina: String(preset) })}
                        className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-ink-900/15 bg-surface text-ink-700 hover:border-primary/40"
                        }`}
                      >
                        {preset === 0 ? "Sin propina" : `S/ ${preset}`}
                      </button>
                    );
                  })}
                </div>
                <TextInput
                  type="number"
                  min="0"
                  step="1"
                  value={chargeForm.propina}
                  onChange={(e) => setChargeForm({ ...chargeForm, propina: e.target.value })}
                  placeholder="0.00"
                  className="tnum"
                />
              </Field>
            </div>

            {chargeForm.tipoComprobante !== "NINGUNO" && (
              <Field
                label={
                  chargeForm.tipoComprobante === "FACTURA"
                    ? "RUC del cliente"
                    : "DNI del cliente (opcional)"
                }
                hint={
                  chargeForm.clienteDoc && !chargeDocOk
                    ? chargeForm.tipoComprobante === "FACTURA"
                      ? "RUC inválido: 11 dígitos con dígito verificador SUNAT."
                      : "DNI inválido: 8 dígitos."
                    : chargeForm.tipoComprobante === "FACTURA"
                      ? "Obligatorio para emitir factura."
                      : "Déjalo vacío para Consumidor final."
                }
              >
                <TextInput
                  type="text"
                  inputMode="numeric"
                  value={chargeForm.clienteDoc}
                  onChange={(e) =>
                    setChargeForm({
                      ...chargeForm,
                      clienteDoc: e.target.value.replace(/\D/g, ""),
                    })
                  }
                  placeholder={
                    chargeForm.tipoComprobante === "FACTURA" ? "20123456789" : "45678901"
                  }
                  className="tnum"
                />
              </Field>
            )}

            {chargeError && (
              <p className="text-xs text-danger" role="alert">
                {chargeError}
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

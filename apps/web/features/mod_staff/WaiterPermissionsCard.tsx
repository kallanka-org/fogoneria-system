"use client";

import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useSession } from "@/components/dashboard/providers/session";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { useWaiterPermissions } from "@/lib/waiter-permissions";

/**
 * Control operativo de permisos delegados al rol Mesero.
 * Solo el jefe de sucursal (`sucursal`) y el dueño (`admin`) pueden activarlos o revocarlos.
 */
export function WaiterPermissionsCard() {
  const { currentUser } = useSession();
  const { notify } = useNotifications();
  const { permissions, togglePermission } = useWaiterPermissions(currentUser?.empresaId);

  const canManage = currentUser?.role === "sucursal" || currentUser?.role === "admin";
  if (!canManage) return null;

  const items = [
    {
      key: "canCheckout" as const,
      title: "Cobrar cuentas en salón",
      description:
        "Permite que el mesero cobre y libere la mesa directamente desde su vista de cuenta.",
      enabled: permissions.canCheckout,
    },
    {
      key: "canAnnul" as const,
      title: "Anular cuentas y comandas pendientes",
      description:
        "Permite que el mesero anule una cuenta abierta (siempre con confirmación y liberando la mesa).",
      enabled: permissions.canAnnul,
    },
  ];

  return (
    <Card className="mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-medium text-ink-900">
            Permisos del mesero en salón
          </h3>
          <p className="text-xs text-ink-400 mt-0.5">
            Define qué acciones críticas de cuenta puede realizar el mesero en esta sucursal.
          </p>
        </div>
        <Badge tone="neutral">Rol: Mesero</Badge>
      </div>

      <div className="divide-y divide-ink-900/[0.06]">
        {items.map((item) => (
          <div
            key={item.key}
            className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">{item.title}</p>
              <p className="text-xs text-ink-400 mt-0.5">{item.description}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={item.enabled}
              aria-label={item.title}
              onClick={() => {
                const next = togglePermission(item.key);
                notify(
                  next ? "Permiso habilitado" : "Permiso revocado",
                  `${item.title}: ${next ? "habilitado" : "deshabilitado"} para meseros.`,
                );
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                item.enabled ? "bg-primary" : "bg-ink-900/20"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  item.enabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}

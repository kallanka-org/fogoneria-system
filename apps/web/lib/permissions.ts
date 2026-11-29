import type { AppRole } from "./auth";
import type { WaiterPermissions } from "./waiter-permissions";

export type OrdersMode = "ordenes" | "cocina";

/** Solo el chef confirma la recepción, y solo en el KDS de cocina. */
export function canConfirmRecepcion(role: AppRole | undefined, mode: OrdersMode): boolean {
  return role === "cocina" && mode === "cocina";
}

/** Solo el chef marca listo, y solo en el KDS de cocina. */
export function canMarkListo(role: AppRole | undefined, mode: OrdersMode): boolean {
  return role === "cocina" && mode === "cocina";
}

/** Solo el mesero anula un pendiente suyo (si el jefe de sucursal lo habilita). */
export function canAnularPendiente(
  role: AppRole | undefined,
  order: { status: string; waiter?: string },
  me: string,
  waiterPerms?: WaiterPermissions,
): boolean {
  return (
    role === "mesero" &&
    (waiterPerms?.canAnnul ?? true) &&
    order.status === "pendiente" &&
    order.waiter === me
  );
}

/** Solo el mesero marca entregado, y solo en su panel. */
export function canMarkEntregado(role: AppRole | undefined): boolean {
  return role === "mesero";
}

/** Solo el mesero crea pedidos. Admin/sucursal/cocina miran en lectura. */
export function canCreateOrder(role: AppRole | undefined): boolean {
  return role === "mesero";
}

/** El mesero abre cuenta y atiende; la sucursal también puede atender salón. */
export function canOpenAccount(role: AppRole | undefined): boolean {
  return role === "mesero" || role === "sucursal";
}

/** Cobran las cuentas la sucursal, el cajero y el admin; el mesero según configuración de sucursal. */
export function canCheckout(role: AppRole | undefined, waiterPerms?: WaiterPermissions): boolean {
  if (role === "mesero") return waiterPerms?.canCheckout ?? true;
  return role === "sucursal" || role === "cajero" || role === "admin";
}

/** Sucursal y admin anulan cuentas; el mesero según configuración de sucursal. */
export function canAnnulAccount(
  role: AppRole | undefined,
  waiterPerms?: WaiterPermissions,
): boolean {
  if (role === "mesero") return waiterPerms?.canAnnul ?? true;
  return role === "sucursal" || role === "admin";
}

/** Reservas: las gestionan sucursal y dueño (servicio al cliente). */
export function canManageReservations(role: AppRole | undefined): boolean {
  return role === "sucursal" || role === "admin";
}

/** Solo la sucursal opera el salón (cambia estados de mesa). El dueño mira en lectura. */
export function canChangeTableStatus(role: AppRole | undefined): boolean {
  return role === "sucursal";
}

/** La caja la operan la sucursal y el cajero. El administrador mira en lectura. */
export function canOperateCash(role: AppRole | undefined): boolean {
  return role === "sucursal" || role === "cajero";
}

/** Solo sucursal y admin anulan comprobantes emitidos (nota de crédito / baja). */
export function canAnnulReceipt(role: AppRole | undefined): boolean {
  return role === "sucursal" || role === "admin";
}

"use client";

import { useCallback, useEffect, useState } from "react";

export type WaiterPermissions = {
  /** Permite al rol mesero cobrar y liberar la mesa desde su panel. */
  canCheckout: boolean;
  /** Permite al rol mesero anular cuentas o comandas pendientes. */
  canAnnul: boolean;
};

export const DEFAULT_WAITER_PERMISSIONS: WaiterPermissions = {
  canCheckout: true,
  canAnnul: true,
};

const EVENT_NAME = "fogoneria:waiter-permissions";

function storageKey(scopeKey?: string | null): string {
  return `fogoneria:waiter-perms:${scopeKey?.trim() || "demo"}`;
}

export function readWaiterPermissions(scopeKey?: string | null): WaiterPermissions {
  if (typeof window === "undefined") return DEFAULT_WAITER_PERMISSIONS;
  try {
    const raw = window.localStorage.getItem(storageKey(scopeKey));
    if (!raw) return DEFAULT_WAITER_PERMISSIONS;
    const parsed = JSON.parse(raw) as Partial<WaiterPermissions>;
    return {
      canCheckout:
        typeof parsed.canCheckout === "boolean"
          ? parsed.canCheckout
          : DEFAULT_WAITER_PERMISSIONS.canCheckout,
      canAnnul:
        typeof parsed.canAnnul === "boolean"
          ? parsed.canAnnul
          : DEFAULT_WAITER_PERMISSIONS.canAnnul,
    };
  } catch {
    return DEFAULT_WAITER_PERMISSIONS;
  }
}

export function writeWaiterPermissions(
  next: WaiterPermissions,
  scopeKey?: string | null,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(scopeKey), JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT_NAME));
  } catch {
    // Ignorar cuotas o entornos sin storage
  }
}

/**
 * Hook sincronizado para los permisos delegados al mesero por el jefe de sucursal.
 * Se persiste por empresa en localStorage y se sincroniza entre pestañas y vistas.
 */
export function useWaiterPermissions(scopeKey?: string | null) {
  const [permissions, setState] = useState<WaiterPermissions>(() =>
    readWaiterPermissions(scopeKey),
  );

  useEffect(() => {
    const sync = () => setState(readWaiterPermissions(scopeKey));
    sync();
    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
      window.removeEventListener("storage", sync);
    };
  }, [scopeKey]);

  const setPermissions = useCallback(
    (next: WaiterPermissions) => {
      setState(next);
      writeWaiterPermissions(next, scopeKey);
    },
    [scopeKey],
  );

  const togglePermission = useCallback(
    (key: keyof WaiterPermissions) => {
      const current = readWaiterPermissions(scopeKey);
      const next = { ...current, [key]: !current[key] };
      setState(next);
      writeWaiterPermissions(next, scopeKey);
      return next[key];
    },
    [scopeKey],
  );

  return { permissions, setPermissions, togglePermission };
}

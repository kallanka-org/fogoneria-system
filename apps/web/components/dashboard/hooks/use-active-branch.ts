'use client';

/**
 * Sucursal activa para llamadas a la API. La vista agregada `todas` no es un
 * UUID de sucursal: en ese caso devuelve `null` para que el endpoint aplique
 * su propio agregado. Para escrituras usar `useTenant().writeBranchId`.
 */
import { useTenant } from '@/features/mod_tenant/provider';

export function useActiveBranchId(): string | null {
  const { activeBranchId, isGeneral } = useTenant();
  return isGeneral ? null : activeBranchId;
}

/** Sucursal concreta para escrituras, incluso desde la vista `todas`. */
export function useWriteBranchId(): string {
  return useTenant().writeBranchId;
}

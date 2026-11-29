"use client";

import Link from "next/link";
import { ArrowUpRight, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { useSession } from "@/components/dashboard/providers/session";
import { BookingsModule } from "@/components/dashboard/salon/BookingsModule";

/**
 * Workspace Reservas: muestra directamente la agenda interactiva con calendario
 * y tabla de reservas del día, más accesos rápidos al mapa y maestro de mesas.
 */
export function BookingsWorkspace() {
  const { currentUser } = useSession();
  const isSucursal = currentUser?.role === "sucursal";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">
          Selecciona un día en el calendario para gestionar turnos, confirmar llegadas o crear reservas.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app/mesas"
            className="inline-flex items-center gap-2 rounded-full border border-ink-900/15 bg-surface px-4 py-2 text-sm font-medium text-ink-800 hover:border-primary/40 hover:text-primary transition-colors"
          >
            <LayoutGrid size={15} />
            Mapa de mesas
            <ArrowUpRight size={14} className="text-ink-400" />
          </Link>
          {isSucursal && (
            <Link
              href="/app/mesas/maestro"
              className="inline-flex items-center gap-2 rounded-full border border-ink-900/15 bg-surface px-4 py-2 text-sm font-medium text-ink-800 hover:border-primary/40 hover:text-primary transition-colors"
            >
              <SlidersHorizontal size={15} />
              Maestro de mesas
              <ArrowUpRight size={14} className="text-ink-400" />
            </Link>
          )}
        </div>
      </div>

      <BookingsModule view="agenda" />
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useTenant } from "@/features/mod_tenant/provider";
import { useSession } from "./providers/session";
import { AppSidebar } from "./AppSidebar";
import { AppTopBar } from "./AppTopBar";
import { Toasts } from "@/components/ui/Toast";
import { modulesNav } from "@/lib/modules-nav";
import { canSwitchBranch, canViewPath, type AppRole } from "@/lib/auth";

const mobileLinks: { href: string; label: string; roles: AppRole[] }[] = [
  { href: "/app", label: "Inicio", roles: ["admin", "sucursal"] },
  { href: "/app/ordenes", label: "Órdenes", roles: ["admin", "sucursal"] },
  { href: "/app/mesas", label: "Mesas", roles: ["admin", "sucursal"] },
  { href: "/app/productos", label: "Platos", roles: ["admin", "sucursal"] },
  { href: "/app/caja", label: "Caja", roles: ["cajero"] },
  { href: "/app/cocina", label: "Cocina", roles: ["cocina"] },
  { href: "/app/mozo", label: "Mis órdenes", roles: ["mesero"] },
];

function MobileBranchSelect() {
  const { branches, activeBranch, setActiveBranch } = useTenant();
  const { currentUser } = useSession();
  if (currentUser && !canSwitchBranch(currentUser.role)) {
    return (
      <span className="px-3 h-10 inline-flex items-center rounded-full text-sm font-medium text-ink-600 border border-ink-900/15 whitespace-nowrap shrink-0">
        {activeBranch.name}
      </span>
    );
  }
  return (
    <select
      value={activeBranch.id}
      onChange={(e) => setActiveBranch(e.target.value)}
      aria-label="Sucursal activa"
      className="px-3 h-10 rounded-full text-sm font-medium bg-surface text-ink-900 border border-ink-900/15 outline-none cursor-pointer shrink-0"
    >
      {branches.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { currentUser } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const role = currentUser?.role;
  const links = mobileLinks.filter((l) => !role || l.roles.includes(role));
  // Cocina y Mesero son vista única tipo tablet: sin sidebar ni nav.
  const isTabletView = pathname.startsWith("/app/cocina") || pathname.startsWith("/app/mozo");

  return (
    <div className="flex h-screen bg-canvas">
      {!isTabletView && <AppSidebar />}
        <div className="flex-1 flex flex-col overflow-hidden">
          <AppTopBar />
          {/* Nav móvil (oculta en vista tablet: Cocina/Mesero son pantalla única) */}
          {!isTabletView && (
          <nav className="md:hidden flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-2 border-b border-ink-900/10 bg-surface">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              className="w-10 h-10 inline-flex items-center justify-center rounded-full border border-ink-900/15 text-ink-600 shrink-0 cursor-pointer"
            >
              <Menu size={18} />
            </button>
            <MobileBranchSelect />
            {links.map((l) => {
              const active =
                l.href === "/app"
                  ? pathname === l.href
                  : pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`px-4 h-10 inline-flex items-center rounded-full text-sm font-medium whitespace-nowrap ${
                    active
                      ? "bg-primary text-white"
                      : "text-ink-600 border border-ink-900/15"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
          )}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar">
            {children}
          </main>
        </div>

      {/* Drawer móvil completo con todos los módulos permitidos para el rol */}
      {mobileMenuOpen && !isTabletView && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-surface h-full flex flex-col border-r border-ink-900/10 shadow-xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-ink-900/10">
              <span className="text-sm font-medium text-ink-900">Menú</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="p-2 rounded-full text-ink-400 hover:text-ink-900 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {modulesNav.map((group) => {
                const visible = group.entries.filter(
                  (entry) => !role || canViewPath(entry.href, role),
                );
                if (visible.length === 0) return null;
                return (
                  <div key={group.label}>
                    <p className="px-3 mb-1 text-xs font-medium uppercase text-ink-400">
                      {group.label}
                    </p>
                    <div className="flex flex-col gap-0.5">
                      {visible.map((entry) => {
                        const active =
                          entry.href === "/app"
                            ? pathname === entry.href
                            : pathname.startsWith(entry.href);
                        return (
                          <Link
                            key={entry.href}
                            href={entry.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                              active
                                ? "bg-primary text-white"
                                : "text-ink-600 hover:bg-primary/[0.05] hover:text-ink-900"
                            }`}
                          >
                            {entry.label}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      <Toasts />
      </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme";
import { ROLE_LABEL } from "@/lib/auth";
import { featureModules } from "@/features/registry";
import { moduleTitles, modulesNav } from "@/lib/modules-nav";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useSession } from "./providers/session";
import { useNotifications } from "./providers/notifications";
import { useWorkspaceActions } from "./providers/workspace-actions";

const navEntries = modulesNav.flatMap((group) => group.entries);

function titleFor(pathname: string) {
  if (moduleTitles[pathname]) return moduleTitles[pathname];
  const navExact = navEntries.find((entry) => entry.href === pathname);
  if (navExact) return navExact.label;
  const feature = featureModules.find((module) => module.path === pathname);
  if (feature) return feature.label;
  const navPrefix = [...navEntries]
    .filter((entry) => entry.href !== "/app" && pathname.startsWith(`${entry.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return navPrefix?.label ?? "Panel";
}

function parentFor(pathname: string): { label: string; href: string } | null {
  const modMatch = pathname.match(/^(\/app\/modulos\/[^/]+)\/.+$/);
  if (modMatch) {
    const parentHref = modMatch[1]!;
    return { label: titleFor(parentHref), href: parentHref };
  }
  if (pathname.startsWith("/app/productos/platos/")) {
    return { label: "Platos", href: "/app/productos/platos" };
  }
  if (pathname.startsWith("/app/productos/")) {
    return { label: "Productos", href: "/app/productos" };
  }
  if (pathname.startsWith("/app/mesas/")) {
    return { label: "Mapa de mesas", href: "/app/mesas" };
  }
  return null;
}

export function AppTopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, logout } = useSession();
  const { notify } = useNotifications();
  const { resetDemoData } = useWorkspaceActions();
  const { theme, toggle } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [pendingReset, setPendingReset] = useState(false);
  const parent = parentFor(pathname);

  return (
    <header className="min-h-16 bg-surface border-b border-ink-900/10 flex items-center gap-3 px-4 sm:px-6 py-2 shrink-0">
      {parent && (
        <Link
          href={parent.href}
          aria-label={`Volver a ${parent.label}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink-900/15 bg-surface px-3 py-1 text-xs font-medium text-ink-600 hover:border-primary/40 hover:text-primary transition-colors whitespace-nowrap"
        >
          <ArrowLeft size={13} />
          {parent.label}
        </Link>
      )}
      <h1 className="text-md font-medium text-ink-900 whitespace-nowrap">
        {titleFor(pathname)}
      </h1>

      <div className="flex-1" />

      {/* Tema claro / oscuro */}
      <button
        type="button"
        onClick={toggle}
        aria-label={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
        className="p-2 text-ink-400 hover:text-ink-900 hover:bg-primary-hover/[0.05] rounded-full transition-colors cursor-pointer"
      >
        {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
      </button>

      {/* Perfil */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setProfileOpen(!profileOpen)}
          className="flex items-center gap-2 cursor-pointer hover:bg-primary-hover/[0.04] p-1.5 rounded-full transition-colors select-none"
          aria-label="Perfil de usuario"
        >
          <span className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-xs font-medium">
            {currentUser?.initials ?? "??"}
          </span>
        </button>

        {profileOpen && (
          <div className="absolute right-0 top-full mt-2 w-56 bg-surface border border-ink-900/10 rounded-2xl shadow-lg py-1 z-50">
            <div className="px-4 py-3 border-b border-ink-900/[0.06]">
              <p className="text-sm font-medium text-ink-900">{currentUser?.name ?? "Sin sesión"}</p>
              <p className="text-xs text-ink-400">{currentUser?.email ?? ""}</p>
              {currentUser && (
                <span className="inline-block mt-1.5 text-xs font-medium text-ink-600 bg-primary/[0.06] rounded-md px-2 py-0.5">
                  {ROLE_LABEL[currentUser.role]}
                </span>
              )}
            </div>
            {(currentUser?.role === "admin" || currentUser?.role === "sucursal" || !currentUser) && (
              <>
                <button
                  type="button"
                  className="w-full text-left px-4 py-2 text-sm text-ink-600 hover:bg-primary-hover/[0.04] cursor-pointer"
                  onClick={() => {
                    setProfileOpen(false);
                    router.push("/app/configuracion");
                  }}
                >
                  Configuración
                </button>
                <div className="border-t border-ink-900/[0.06] my-1" />
              </>
            )}
            {!currentUser?.empresaId && (
              <button
                type="button"
                className="w-full text-left px-4 py-2 text-sm text-ink-600 hover:bg-primary-hover/[0.04] cursor-pointer"
                onClick={() => {
                  setProfileOpen(false);
                  setPendingReset(true);
                }}
              >
                Reiniciar datos demo
              </button>
            )}
            <button
              type="button"
              className="w-full text-left px-4 py-2 text-sm text-ink-900 hover:bg-primary-hover/[0.04] cursor-pointer"
              onClick={() => {
                setProfileOpen(false);
                logout();
              }}
            >
              Cerrar sesión
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingReset}
        title="Reiniciar datos demo"
        message="¿Volver al estado inicial? Se perderán cuentas, ventas y cambios guardados en este navegador."
        confirmLabel="Reiniciar"
        danger
        onConfirm={() => {
          resetDemoData();
          notify("Datos reiniciados", "La demo volvió a su estado inicial.");
          setPendingReset(false);
        }}
        onCancel={() => setPendingReset(false)}
      />
    </header>
  );
}

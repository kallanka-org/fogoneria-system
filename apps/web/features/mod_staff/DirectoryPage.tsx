"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Empleado, RolEmpresa } from "@fogoneria/contracts/mod_staff";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select, TextInput } from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";
import { useSession } from "@/components/dashboard/providers/session";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { useBranchScope } from "@/components/dashboard/hooks/use-branch-scope";
import { StaffModule } from "./StaffModule";
import { rrhhApi } from "./api";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "?";
}

/**
 * Directorio real de colaboradores: conectado a `GET/POST/PATCH /staff/employees`
 * y `GET /staff/roles`. En modo demo sin sesión usa `StaffModule`.
 */
export function DirectoryPage() {
  const { hasSession, currentUser } = useSession();
  const { notify } = useNotifications();
  const { activeBranchId, branches } = useBranchScope();

  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [roles, setRoles] = useState<RolEmpresa[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Empleado | null>(null);
  const [nombre, setNombre] = useState("");
  const [rolId, setRolId] = useState("");
  const [sucursalId, setSucursalId] = useState("");
  const [activo, setActivo] = useState(true);
  const [saving, setSaving] = useState(false);

  const canManage = currentUser?.role === "admin" || currentUser?.role === "sucursal";
  const branchQuery =
    currentUser?.role === "admin" && activeBranchId && activeBranchId.length > 20
      ? activeBranchId
      : undefined;

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSession) return;
      setLoading(true);
      setError(null);
      try {
        const [emps, roleList] = await Promise.all([
          rrhhApi.listEmpleados({
            sucursalId: branchQuery,
            activo: !showInactive,
            signal,
          }),
          rrhhApi.listRoles({ signal }),
        ]);
        setEmpleados(emps);
        setRoles(roleList);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar el directorio.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [hasSession, branchQuery, showInactive],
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
    (id: string) => branches?.find((b) => b.id === id)?.name ?? id.slice(0, 8),
    [branches],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return empleados;
    return empleados.filter(
      (e) =>
        e.nombre.toLowerCase().includes(q) ||
        (e.rol ?? "").toLowerCase().includes(q) ||
        branchNameOf(e.sucursalId).toLowerCase().includes(q),
    );
  }, [empleados, search, branchNameOf]);

  if (!hasSession) {
    return <StaffModule tab="equipo" />;
  }

  const realBranches = (branches ?? []).filter((b) => b.id.length > 20);

  const openCreate = () => {
    setEditing(null);
    setNombre("");
    setRolId(roles[0]?.id ?? "");
    setSucursalId(branchQuery ?? realBranches[0]?.id ?? "");
    setActivo(true);
    setModalOpen(true);
  };

  const openEdit = (emp: Empleado) => {
    setEditing(emp);
    setNombre(emp.nombre);
    setRolId(emp.rolId ?? roles.find((r) => r.nombre === emp.rol)?.id ?? roles[0]?.id ?? "");
    setSucursalId(emp.sucursalId);
    setActivo(emp.activo);
    setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!nombre.trim() || !rolId) return;
    setSaving(true);
    try {
      if (editing) {
        await rrhhApi.updateEmpleado(editing.id, {
          nombre: nombre.trim(),
          rolId,
          activo,
        });
        notify("Colaborador actualizado", `${nombre.trim()} guardado correctamente.`);
      } else {
        await rrhhApi.createEmpleado({
          nombre: nombre.trim(),
          rolId,
          ...(sucursalId ? { sucursalId } : {}),
        });
        notify("Colaborador agregado", `${nombre.trim()} se incorporó al equipo.`);
      }
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notify("No se pudo guardar", err instanceof Error ? err.message : "Reintenta.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <TextInput
            placeholder="Buscar por nombre, rol o sucursal"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />
          <Button
            type="button"
            variant={!showInactive ? "primary" : "secondary"}
            onClick={() => setShowInactive(false)}
          >
            Activos
          </Button>
          <Button
            type="button"
            variant={showInactive ? "primary" : "secondary"}
            onClick={() => setShowInactive(true)}
          >
            Inactivos
          </Button>
        </div>
        {canManage && (
          <Button type="button" onClick={openCreate}>
            + Nuevo colaborador
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-ink-400">Cargando directorio...</p>
      ) : filtered.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-400">
            No se encontraron colaboradores {showInactive ? "inactivos" : "activos"}.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((e) => (
            <Card key={e.id} className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center text-nav font-medium shrink-0">
                {initialsOf(e.nombre)}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink-900 truncate">{e.nombre}</p>
                <p className="text-xs text-ink-400 truncate">
                  {e.rol ?? "Sin rol"} · {branchNameOf(e.sucursalId)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <Badge tone={e.enTurno ? "success" : "neutral"} dot>
                  {e.enTurno ? "En turno" : e.activo ? "Descanso" : "Inactivo"}
                </Badge>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => openEdit(e)}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Editar
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <Modal
          onClose={() => setModalOpen(false)}
          title={editing ? "Editar colaborador" : "Nuevo colaborador"}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="emp-name" className="block text-xs font-medium text-ink-600 mb-1">
                Nombre completo
              </label>
              <TextInput
                id="emp-name"
                required
                minLength={2}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Lucía Mendoza"
              />
            </div>

            <div>
              <label htmlFor="emp-role" className="block text-xs font-medium text-ink-600 mb-1">
                Rol operativo
              </label>
              <Select
                id="emp-role"
                required
                value={rolId}
                onChange={(e) => setRolId(e.target.value)}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </Select>
            </div>

            {!editing && currentUser?.role === "admin" && realBranches.length > 0 && (
              <div>
                <label htmlFor="emp-branch" className="block text-xs font-medium text-ink-600 mb-1">
                  Sucursal
                </label>
                <Select
                  id="emp-branch"
                  required
                  value={sucursalId}
                  onChange={(e) => setSucursalId(e.target.value)}
                >
                  {realBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {editing && (
              <label className="flex items-center gap-2 text-sm text-ink-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                />
                Colaborador activo
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving || !nombre.trim() || !rolId}>
                {saving ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

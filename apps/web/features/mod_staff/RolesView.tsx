"use client";

import { useCallback, useEffect, useState } from "react";
import type { RolEmpresa } from "@fogoneria/contracts/mod_staff";
import { initialEmployees } from "@/lib/erp";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { Field, TextInput, Textarea } from "@/components/ui/fields";
import { Toolbar } from "@/components/ui/Toolbar";
import { TableCard, THead, TH, TR, TD, RowActions } from "@/components/ui/data-table";
import { useNotifications } from "@/components/dashboard/providers/notifications";
import { useSession } from "@/components/dashboard/providers/session";
import { useStaff } from "@/features/mod_staff/provider";
import { WaiterPermissionsCard } from "./WaiterPermissionsCard";
import { rrhhApi } from "./api";

/** Maestro de Roles: define los roles operativos del equipo. */
export function RolesView() {
  const { hasSession, currentUser } = useSession();
  const { roles, setRoles } = useStaff();
  const { notify } = useNotifications();
  const [apiRoles, setApiRoles] = useState<RolEmpresa[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", description: "" });
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  const canManage = !hasSession || currentUser?.role === "admin" || currentUser?.role === "sucursal";

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSession) return;
      setLoading(true);
      try {
        const list = await rrhhApi.listRoles({ signal });
        setApiRoles(list);
      } catch (err) {
        if (signal?.aborted) return;
        notify("No se pudieron cargar los roles", err instanceof Error ? err.message : "Reintenta.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [hasSession, notify],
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

  const rows = hasSession
    ? apiRoles
        .filter((r) => r.activo)
        .map((r) => ({
          id: r.id,
          name: r.nombre,
          description: r.descripcion ?? "",
          count: r.empleadosCount,
        }))
    : roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        count: initialEmployees.filter((e) => e.role === r.name).length,
      }));

  const openCreate = () => {
    setEditingId(null);
    setForm({ name: "", description: "" });
    setModalOpen(true);
  };

  const openEdit = (id: string) => {
    const r = rows.find((x) => x.id === id);
    if (!r) return;
    setEditingId(id);
    setForm({ name: r.name, description: r.description });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) return;
    if (hasSession) {
      setSaving(true);
      try {
        if (editingId) {
          await rrhhApi.updateRole(editingId, {
            nombre: form.name.trim(),
            descripcion: form.description.trim(),
          });
          notify("Rol actualizado", `"${form.name.trim()}" guardado.`);
        } else {
          await rrhhApi.createRole({
            nombre: form.name.trim(),
            descripcion: form.description.trim() || undefined,
          });
          notify("Rol creado", `"${form.name.trim()}" añadido al maestro.`);
        }
        setModalOpen(false);
        await refresh();
      } catch (err) {
        notify("No se pudo guardar el rol", err instanceof Error ? err.message : "Reintenta.");
      } finally {
        setSaving(false);
      }
      return;
    }

    if (editingId) {
      setRoles(roles.map((r) => (r.id === editingId ? { ...r, description: form.description } : r)));
      notify("Rol actualizado", `"${form.name}" guardado.`);
    } else {
      const id = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      setRoles([...roles, { id, name: form.name, description: form.description }]);
      notify("Rol creado", `"${form.name}" añadido al maestro.`);
    }
    setModalOpen(false);
  };

  const remove = async (id: string) => {
    const role = rows.find((r) => r.id === id);
    if (!role || role.count > 0) return;

    if (hasSession) {
      try {
        await rrhhApi.updateRole(id, { activo: false });
        setPendingDelete(null);
        notify("Rol desactivado", "Se retiró del maestro.");
        await refresh();
      } catch (err) {
        notify("No se pudo eliminar", err instanceof Error ? err.message : "Reintenta.");
      }
      return;
    }

    setRoles(roles.filter((r) => r.id !== id));
    setPendingDelete(null);
    notify("Rol eliminado", "Se retiró del maestro.");
  };

  return (
    <div>
      <WaiterPermissionsCard />
      <Toolbar
        left={
          <p className="text-sm text-ink-400">
            {loading ? "Cargando roles…" : `${rows.length} roles operativos.`}
          </p>
        }
        right={
          canManage ? (
            <Button onClick={openCreate}>
              + Nuevo rol
            </Button>
          ) : undefined
        }
      />

      <TableCard>
        <THead>
          <tr>
            <TH>Rol</TH>
            <TH>Descripción</TH>
            <TH>Equipo</TH>
            <TH right>Acciones</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((r) => (
            <TR key={r.id}>
              <TD tone="strong">{r.name}</TD>
              <TD>{r.description || "—"}</TD>
              <TD className="tnum">
                {r.count} persona{r.count === 1 ? "" : "s"}
              </TD>
              <TD right nowrap>
                {canManage ? (
                  <RowActions
                    onEdit={() => openEdit(r.id)}
                    onDelete={() => setPendingDelete({ id: r.id, name: r.name })}
                    deleteDisabled={r.count > 0}
                    deleteTitle={r.count > 0 ? "Tiene equipo asignado" : "Eliminar"}
                  />
                ) : (
                  <span className="text-xs text-ink-400">—</span>
                )}
              </TD>
            </TR>
          ))}
        </tbody>
      </TableCard>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Eliminar rol"
        message={
          pendingDelete
            ? `¿Eliminar el rol "${pendingDelete.name}"? Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Eliminar"
        danger
        onConfirm={() => pendingDelete && void remove(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />

      {modalOpen && (
        <Modal
          onClose={() => setModalOpen(false)}
          title={editingId ? "Editar rol" : "Nuevo rol"}
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={saving || !form.name.trim()} onClick={() => void save()}>
                {saving ? "Guardando..." : "Guardar"}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <Field label="Nombre">
              <TextInput
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                disabled={!!editingId && !hasSession}
                placeholder="Ej. Anfitrión"
                className="disabled:opacity-50"
              />
            </Field>
            <Field label="Descripción">
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={2}
              />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

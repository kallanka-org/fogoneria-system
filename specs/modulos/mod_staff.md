# staff — especificación

**Estado:** Mixto (asistencia/turnos reales; directorio/roles/propinas demo) · **Última revisión:** 2026-11-21

## 1. Propósito

Personal del restaurante: plan de turnos, marcación de asistencia y reparto del pozo de propinas del día. La propina se **suma de lo cobrado**, no se escribe a mano.

## 2. Superficies

| Capa | Dónde vive | Estado |
|---|---|---|
| Backend | `apps/api/src/modules/mod_staff/` | real |
| Web | `apps/web/features/mod_staff/` (`AttendancePage`, `ShiftsPage`, `StaffModule`, `RolesView`, `StaffWorkspace`) | real/demo |
| Contrato | `packages/contracts/src/mod_staff.ts` | sí |
| Datos | `empleados`, `roles_empresa`, `turnos_plan`, `asistencias`, `pozos_propinas`, `repartos_propinas`, `ordenes.propina` | `20261019000000_init` |

## 3. API

| Método | Ruta | Roles | Qué hace |
|---|---|---|---|
| `GET` | `/staff/employees` | autenticado | Personal con su rol |
| `GET` | `/staff/shifts` | autenticado | Plan de turnos del día |
| `POST` | `/staff/shifts` | admin/sucursal | Asigna turno |
| `DELETE` | `/staff/shifts/:id` | admin/sucursal | Quita turno |
| `GET` | `/staff/attendance` | autenticado | Marcación del día |
| `POST` | `/staff/attendance` | admin, sucursal, cajero | Upsert de marcación |
| `GET` | `/staff/tips` | autenticado | Pozos del día |
| `GET` | `/staff/tips/:id` | autenticado | Detalle del pozo |
| `POST` | `/staff/tips/calculate` | admin/sucursal | Calcula y reparte |
| `POST` | `/staff/tips/:id/confirm` | admin/sucursal | Confirma reparto (idempotente) |

Reglas:
- Pozo = suma de `ordenes.propina` del día en la sucursal.
- Reparten **solo** asistencias `PRESENTE`/`TARDANZA`; una `FALTA` no cobra.
- Reparto exacto al céntimo (`repartirPropinas`: base truncada + residuo de a un céntimo); la suma cuadra con el pozo.
- Un pozo por sucursal y día (409 si se repite); confirmar es idempotente.
- La marcación es upsert por `(empleado_id, fecha)`.
- El plan de turnos **sí** se puede borrar (es operativo, no contable). Los pozos no: se confirman.
- `ADMIN_GLOBAL` indica `sucursalId` en el body donde aplique.

## 4. Datos

- `empleados`: `usuario_id`, `rol_empresa_id`, `sucursal_id`, `activo`, `deleted_at`.
- `turnos_plan`: empleado + fecha + `bloque_turno` (`MANANA|TARDE|NOCHE|DESCANSO`), único.
- `asistencias`: estado (`PRESENTE|TARDANZA|FALTA|DESCANSO`), hora; único por empleado/fecha.
- `pozos_propinas`: total, fecha, sucursal, estado (`CALCULADO|REPARTIDO`), único por sucursal/día.
- `repartos_propinas`: importe por empleado (append-only).

## 5. UI y rutas

- `/app/modulos/personal/asistencia` → `AttendancePage`: KPIs, marcación y pozos.
- `/app/modulos/personal/turnos` → `ShiftsPage`: asignar/quitar turno por empleado, día y bloque.
- `/app/modulos/personal/{directorio,roles,propinas}` → `StaffModule`/`RolesView` de `features/mod_staff` (**demo**).

## 6. Pruebas

- Cobertura p4 (2026-11-20): ramas de datos, errores 400/404/409, filtros y transiciones con Prisma mockeado; sin cambios de comportamiento.

- Cobertura Fase 1 (2026-11-20): tests de hooks (BI, RRHH, catálogo), DTO de precios y componentes del shell con RTL/jsdom; sin cambios de comportamiento.

- Cobertura p2 (2026-11-20): tests de ramas de error y servicios (Prisma/tenant extension, promociones, precios, caja, RRHH, CRM) y SSR de providers/páginas; sin cambios de comportamiento.

- Cobertura (2026-11-20): se añadieron tests de controlador, DTO, mapper y ramas de error para subir la cobertura de Sonar; sin cambios de comportamiento.

- Refactor de duplicación (2026-11-20): empresa, sucursal y filtro salen de `TenantScopedService` (`apps/api/src/common/tenant/branch-scope.ts`); reglas, mensajes y scoping no cambian.

| Suite | Archivo |
|---|---|
| Unit | `staff.service.spec.ts`, `staff.rules.spec.ts` |
| e2e | `test/staff.e2e-spec.ts` |
| DB | `test/db/propinas.db-spec.ts` |
| Web | `features/mod_staff/staff.test.ts`, `features/mod_staff/staff-roles.test.tsx`, `features/mod_staff/RolesView.rtl.test.tsx` |

## 7. Deuda conocida

- Retiro de `ModulesProvider`: la vista usa hooks por módulo (`useSession`, `useLiveData`, `useWorkspaceActions` y los providers de su feature); sin cambio funcional. `useModules()` queda como hook puro de compatibilidad.

- F6b: `StaffProvider`/`useStaff` (`features/mod_staff/provider.tsx`) es dueño de los roles demo; persiste `fogoneria:staff:v1:<tenant>` y sincroniza por `BroadcastChannel`. `ModulesProvider` lo reexporta.

- Paridad de módulos (2026-11-21): feature `features/mod_staff/` y contrato `packages/contracts/src/mod_staff.ts` con el mismo ID que el backend. El subpath antiguo queda como alias `@deprecated` durante una release.
- Fase 5 (2026-11-21): `StaffModule`, `RolesView` y `StaffWorkspace` se movieron desde `components/erp` a la feature.

- **Actualización (2026-11-28)**: agregados CRUD de empleados (`POST/PATCH /staff/employees`) y roles (`GET/POST/PATCH /staff/roles`), `GET /staff/tips/by-worker`, validación de `sucursal_id` para `GERENTE_SUCURSAL`, sincronización de `en_turno`/`hora_entrada`/`hora_salida`, bloque `DESCANSO`, y conectadas las vistas reales `StaffWorkspace`, `DirectoryPage`, `TipsPage` y `RolesView`.
- No hay horario contractual ni control de horas extra.
- El reparto de pozo asume partes iguales; las propinas nominales por mesero se muestran aparte desde Caja.

## 8. Trazabilidad

- Jira: AYCDS-33 (API), AYCDS-45 (UI).
- PRs: #33, #42, #43.
- Docs: [decisiones](../../docs/decisiones.md) (pozo desde propina cobrada, reparto exacto).

## 9. Próximos pasos

1. Conectar directorio/roles/propinas o retirarlos del menú.
2. Reparto ponderado por rol si el negocio lo pide.

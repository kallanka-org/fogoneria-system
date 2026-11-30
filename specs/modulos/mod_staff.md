# staff — especificación

**Estado:** Real (asistencia, turnos, directorio, roles y propinas) · **Última revisión:** 2026-11-29

## 1. Propósito

Personal del restaurante: plan de turnos, marcación de asistencia y reparto del pozo de propinas del día. La propina se **suma de lo cobrado**, no se escribe a mano.

## 2. Superficies

| Capa | Dónde vive | Estado |
|---|---|---|
| Backend | `apps/api/src/modules/mod_staff/` | real |
| Web | `apps/web/features/mod_staff/` (`AttendancePage`, `ShiftsPage`, `StaffModule`, `RolesView`, `StaffWorkspace`, `DirectoryPage`, `TipsPage`) | real |
| Contrato | `packages/contracts/src/mod_staff.ts` | sí |
| Datos | `empleados`, `roles_empresa`, `turnos_plan`, `asistencias`, `pozos_propinas`, `repartos_propinas`, `ordenes.propina` | `20261019000000_init` |

## 3. API

| Método | Ruta | Roles | Qué hace |
|---|---|---|---|
| `GET` | `/staff/employees` | autenticado | Personal con su rol |
| `POST` | `/staff/employees` | admin/sucursal | Crea colaborador en la sucursal |
| `PATCH` | `/staff/employees/:id` | admin/sucursal | Edita nombre, rol o estado |
| `GET` | `/staff/roles` | autenticado | Roles operativos con conteo |
| `POST` | `/staff/roles` | admin/sucursal | Crea rol operativo |
| `PATCH` | `/staff/roles/:id` | admin/sucursal | Edita rol operativo |
| `GET` | `/staff/shifts` | autenticado | Plan de turnos del día |
| `POST` | `/staff/shifts` | admin/sucursal | Asigna turno |
| `DELETE` | `/staff/shifts/:id` | admin/sucursal | Quita turno |
| `GET` | `/staff/attendance` | autenticado | Marcación del día |
| `POST` | `/staff/attendance` | admin, sucursal, cajero | Upsert de marcación |
| `GET` | `/staff/tips` | autenticado | Pozos del día |
| `GET` | `/staff/tips/:id` | autenticado | Detalle del pozo |
| `GET` | `/staff/tips/by-worker` | admin, sucursal, cajero | Propinas cobradas del día por trabajador |
| `POST` | `/staff/tips/calculate` | admin/sucursal | Calcula y reparte |
| `POST` | `/staff/tips/:id/confirm` | admin/sucursal | Confirma reparto (idempotente) |

Reglas:
- Pozo = suma de las propinas **cobradas** del día en la sucursal (`movimientos_caja` con concepto `Propina%`), no de `ordenes.created_at`.
- `GET /staff/tips/by-worker` usa la misma fuente y la fecha de cobro; así el pozo y el reporte por trabajador cuadran.
- Reparten **solo** asistencias `PRESENTE`/`TARDANZA`; una `FALTA` no cobra.
- Reparto exacto al céntimo (`repartirPropinas`: base truncada + residuo de a un céntimo); la suma cuadra con el pozo.
- Un pozo por sucursal y día (409 si se repite); confirmar es idempotente.
- `GET /staff/tips/by-worker` se imputa por la **fecha de cobro** (`movimientos_caja` con concepto `Propina%`), no por `ordenes.created_at`; solo admin, sucursal y cajero.
- `GERENTE_SUCURSAL` solo opera su sucursal; el CRUD de empleados/roles y los tips validan ese alcance.
- La marcación es upsert por `(empleado_id, fecha)`; `hora_entrada`/`hora_salida` y `en_turno` se derivan de la marcación y del plan.
- `DESCANSO` es un bloque del plan y un estado de asistencia; no cuenta para el reparto.
- El plan de turnos **sí** se puede borrar (es operativo, no contable). Los pozos no: se confirman.
- `ADMIN_GLOBAL` indica `sucursalId` en el body donde aplique.

## 4. Datos

- `empleados`: `usuario_id`, `rol_id`, `sucursal_id`, `activo`, `deleted_at`.
- `turnos_plan`: empleado + fecha + `bloque_turno` (`MANANA|TARDE|NOCHE|DESCANSO`), único.
- `asistencias`: estado (`PRESENTE|TARDANZA|FALTA|DESCANSO`), hora; único por empleado/fecha.
- `pozos_propinas`: total, fecha, sucursal, estado (`CALCULADO|REPARTIDO`), único por sucursal/día.
- `repartos_propinas`: importe por empleado (append-only).

## 5. UI y rutas

- `/app/modulos/personal/asistencia` → `AttendancePage`: KPIs, marcación y pozos.
- `/app/modulos/personal/turnos` → `ShiftsPage`: asignar/quitar turno por empleado, día y bloque.
- `/app/modulos/personal/{directorio,roles,propinas}` → `StaffModule`/`StaffWorkspace`/`DirectoryPage`/`RolesView`/`TipsPage` reales.
- El mesero puede cobrar desde su panel (política del PR); la anulación de cuentas queda en sucursal/admin. No se usa `localStorage` para autorizar.

## 6. Pruebas

- Cobertura p4 (2026-11-20): ramas de datos, errores 400/404/409, filtros y transiciones con Prisma mockeado; sin cambios de comportamiento.

- Cobertura Fase 1 (2026-11-20): tests de hooks (BI, RRHH, catálogo), DTO de precios y componentes del shell con RTL/jsdom; sin cambios de comportamiento.

- Cobertura p2 (2026-11-20): tests de ramas de error y servicios (Prisma/tenant extension, promociones, precios, caja, RRHH, CRM) y SSR de providers/páginas; sin cambios de comportamiento.

- Cobertura (2026-11-20): se añadieron tests de controlador, DTO, mapper y ramas de error para subir la cobertura de Sonar; sin cambios de comportamiento.

- Refactor de duplicación (2026-11-20): empresa, sucursal y filtro salen de `TenantScopedService` (`apps/api/src/common/tenant/branch-scope.ts`); reglas, mensajes y scoping no cambian.

| Suite | Archivo |
|---|---|
| Unit | `staff.service.spec.ts`, `staff.rules.spec.ts`, `staff.crud.spec.ts`, `staff.service.extra.spec.ts`, `staff.service.f4.spec.ts` |
| e2e | `test/staff.e2e-spec.ts` |
| DB | `test/db/propinas.db-spec.ts` |
| Web | `features/mod_staff/staff.test.ts`, `staff-roles.test.tsx`, `RolesView.rtl.test.tsx`, `DirectoryPage.rtl.test.tsx`, `TipsPage.rtl.test.tsx` |

## 7. Deuda conocida

- Retiro de `ModulesProvider`: la vista usa hooks por módulo (`useSession`, `useLiveData`, `useWorkspaceActions` y los providers de su feature); sin cambio funcional. `useModules()` queda como hook puro de compatibilidad.

- F6b: `StaffProvider`/`useStaff` (`features/mod_staff/provider.tsx`) es el fallback demo de roles sin sesión; con sesión manda la API. Persiste `fogoneria:staff:v1:<tenant>` y sincroniza por `BroadcastChannel`.
- Paridad de módulos (2026-11-21): feature `features/mod_staff/` y contrato `packages/contracts/src/mod_staff.ts` con el mismo ID que el backend. El subpath antiguo queda como alias `@deprecated` durante una release.
- Fase 5 (2026-11-21): `StaffModule`, `RolesView` y `StaffWorkspace` se movieron desde `components/erp` a la feature.
- **Actualización (2026-11-29)**: CRUD real de empleados/roles, `GET /staff/tips/by-worker` desde caja (fecha de cobro), alcance por sucursal para `GERENTE_SUCURSAL`, bloque `DESCANSO` y vistas `StaffWorkspace`/`DirectoryPage`/`TipsPage`/`RolesView` conectadas.
- No hay horario contractual ni control de horas extra.
- El reparto de pozo asume partes iguales; las propinas nominales por mesero se muestran aparte desde Caja.
- La delegación de cobro por sucursal requiere un permiso de servidor; se retiró el toggle en `localStorage`.

## 8. Trazabilidad

- Jira: AYCDS-33 (API), AYCDS-45 (UI).
- PRs: #33, #42, #43.
- Docs: [decisiones](../../docs/decisiones.md) (pozo desde propina cobrada, reparto exacto).

## 9. Próximos pasos

1. Reparto ponderado por rol si el negocio lo pide.
2. Permiso de cobro por sucursal en servidor si se quiere delegar (hoy el mesero puede cobrar y la anulación de cuentas es de sucursal/admin).
3. Evaluar horario contractual y horas extra.

# inventory — especificación

**Estado:** Real (kardex, semáforo, maestro de insumos y escandallos) · **Última revisión:** 2026-11-29

## 1. Propósito

Descontar insumos según la receta cuando la comanda se entrega y avisar cuando el stock cae. El stock es **por sucursal**; los insumos y recetas son de empresa.

## 2. Superficies

| Capa | Dónde vive | Estado |
|---|---|---|
| Backend | `apps/api/src/modules/mod_inventory/` (`inventory.service`, `stock-alerts.service`) | real |
| Web | `apps/web/features/mod_inventory/` (`InventoryPage` real, `MovementsPage` real, `InventoryHubPage`) | real |
| Contrato | `packages/contracts/src/mod_inventory.ts` | sí |
| Datos | `insumos`, `stocks_sucursal`, `movimientos_inventario`, `escandallos_recetas`, `combos_platos`, `alertas_stock` | `20261019000000_init`, `20261110120000_alertas_stock` |

## 3. API

| Método | Ruta | Roles | Qué hace |
|---|---|---|---|
| `GET` | `/inventory/stock` | autenticado | Semáforo `AGOTADO|BAJO|OPTIMO` desde `v_stock_bajo` |
| `GET` | `/inventory/movements` | autenticado | Kardex con insumo, folio y fechas (`limit` ≤500) |
| `POST` | `/inventory/items` | admin/sucursal | Crea insumo + stock inicial + movimiento `ENTRADA` |
| `POST` | `/inventory/movements` | admin/sucursal | Registra `ENTRADA`, `SALIDA`, `AJUSTE` o `MERMA` |
| `GET` | `/inventory/recipes` | autenticado | Platos activos con su escandallo |
| `PUT` | `/inventory/recipes/:platoId` | admin/sucursal | Reemplaza la receta y recalcula `platos.costo_real` |
| `POST` | `/inventory/alerts/check` | admin/sucursal | Reconcilia alertas y dispara webhook |

Reglas:
- **Kardex al `ENTREGADO`**, no al crear: `consumeOrder` explota la receta (`cantidad × cantidad_por_plato`), expande combos con `combos_platos.cantidad`, agrega por insumo y descuenta con `updateMany` optimista.
- **Escritura manual:** `createItem` crea insumo, stock y movimiento inicial en la transacción del request; `createManualMovement` actualiza con condición sobre la cantidad leída y rechaza `SALIDA`/`MERMA` si no alcanza el stock; `saveRecipe` reemplaza líneas y recalcula el costo en la misma transacción. `ADMIN_GLOBAL` debe indicar `sucursalId`; la API valida que sea de su empresa.
- Idempotente por `SALIDA` de la orden; omite platos sin receta y los reporta en `sinReceta`.
- El stock **no baja de cero** (`CHECK`): el faltante queda en 0 y el movimiento guarda lo consumido.
- Corre en la transacción del request: si el kardex falla, la entrega no se confirma.
- Alertas: una fila por insumo y sucursal, **se borra al reponer**; cron cada 10 min (`EVERY_10_MINUTES`); sin `STOCK_WEBHOOK_URL` registra y no envía. Con URL, HMAC-SHA256 en `X-Fogoneria-Signature`.

## 4. Datos

- `insumos`: nombre, unidad.
- `stocks_sucursal`: `insumo_id`, `sucursal_id`, `cantidad` (CHECK ≥ 0), `stock_minimo`.
- `movimientos_inventario`: `tipo` (`ENTRADA|SALIDA|AJUSTE|MERMA`), `cantidad`, `orden_id`, folio; append-only.
- `escandallos_recetas`: PK compuesta (`plato_id`, `insumo_id`), `cantidad_por_plato`.
- `alertas_stock`: `estado`, `notificado_at`.

## 5. UI y rutas

- `/app/modulos/inventario/movimientos` → `MovementsPage`: semáforo + kardex reales.
- `/app/modulos/inventario/stock` → `InventoryPage`: maestro de insumos, stock por sucursal y ajustes reales.
- `/app/modulos/inventario` (hub) → `InventoryHubPage` con KPIs reales, gráfico de salud y accesos a Stock/Escandallos/Kardex.

## 6. Pruebas

- Cobertura p4 (2026-11-20): ramas de datos, errores 400/404/409, filtros y transiciones con Prisma mockeado; sin cambios de comportamiento.

- Cobertura p3 (2026-11-20): tests de ramas de error de órdenes/SaaS/reservas/mesas y variantes de sesión en caja, comprobantes, clientes e inventario; sin cambios de comportamiento. Se amplió con RTL de páginas y flujos (estados, permisos y acciones).

- Cobertura p2 (2026-11-20): tests de ramas de error y servicios (Prisma/tenant extension, promociones, precios, caja, RRHH, CRM) y SSR de providers/páginas; sin cambios de comportamiento.

- Cobertura (2026-11-20): se añadieron tests de controlador, DTO, mapper y ramas de error para subir la cobertura de Sonar; sin cambios de comportamiento.

| Suite | Archivo |
|---|---|
| Unit | `inventory.service.spec.ts`, `inventory.movements.spec.ts`, `stock-alerts.service.spec.ts`, `inventory.write.spec.ts` |
| e2e | `test/inventory-alerts.e2e-spec.ts` |
| DB | `kardex.db-spec.ts`, `alertas-stock.db-spec.ts` |
| Web | `features/mod_inventory/inventory.test.ts`, `InventoryPage.rtl.test.tsx`, `InventoryHubPage.rtl.test.tsx` |

## 7. Deuda conocida

- Retiro de `ModulesProvider`: la vista usa hooks por módulo (`useSession`, `useLiveData`, `useWorkspaceActions` y los providers de su feature); sin cambio funcional. `useModules()` queda como hook puro de compatibilidad.

- F6b: `InventoryProvider`/`useInventory` (`features/mod_inventory/provider.tsx`) es el fallback demo sin sesión; con sesión manda la API. Persiste `fogoneria:inventory:v1:<tenant>` y sincroniza por `BroadcastChannel`.
- Metadata (2026-11-21): `features/mod_inventory/module.ts` describe la entrada de nav del registry generado; no cambia el estado.
- Paridad de módulos (2026-11-21): feature `features/mod_inventory/` y contrato `packages/contracts/src/mod_inventory.ts` con el mismo ID que el backend. El subpath antiguo queda como alias `@deprecated` durante una release.
- **Actualización (2026-11-29)**: cerrados los endpoints de maestros/ajustes/escandallos de AYCDS-24; la UI de Stock y Escandallos deja de ser demo. `createManualMovement` usa concurrencia optimista y rechaza salidas sin stock.
- AYCDS-29 (pruebas cruzadas inventario↔ventas) sigue pendiente.

## 8. Trazabilidad

- Jira: AYCDS-11 (kardex), AYCDS-13 (semáforo/alertas), AYCDS-24 (UI), AYCDS-23/29 (pendientes).
- PRs: #28, #37, #40.
- Docs: [decisiones](../../docs/decisiones.md) (descuento al entregar, stock ≥ 0).

## 9. Próximos pasos

1. Pruebas cruzadas inventario↔ventas (AYCDS-29).
2. Definir merma/rendimiento si el negocio lo pide.

# receipts — especificación

**Estado:** Mixto (emisión real; SUNAT pendiente de OSE) · **Última revisión:** 2026-11-21

## 1. Propósito

Emitir y anular el comprobante de una comanda ya cobrada, con serie y correlativo por empresa. Es el documento fiscal, no una forma de cobrar.

## 2. Superficies

| Capa | Dónde vive | Estado |
|---|---|---|
| Backend | `apps/api/src/modules/mod_receipts/` | real |
| Web | `apps/web/features/mod_receipts/` (`ComprobantesPage`, `api.ts`) | real |
| Contrato | `packages/contracts/src/mod_receipts.ts` (`desgloseIgv`, SUNAT «pendiente de OSE») | sí |
| Datos | `comprobantes`, `secuencias`, `ordenes` | `20261019000000_init`, `20261027120000_secuencias_tenant`, `20261106140000_reversion_financiera` |

## 3. API

| Método | Ruta | Roles | Qué hace |
|---|---|---|---|
| `GET` | `/receipts` | admin, sucursal, cajero | Lista con filtros (día de Lima, tipo, estado, sucursal) |
| `GET` | `/receipts/:id` | mismos | Detalle con IGV |
| `POST` | `/receipts` | admin, sucursal, cajero, mesero | Emite sobre comanda `PAGADA` |
| `POST` | `/receipts/:id/void` | admin, sucursal | Anula con motivo obligatorio |

Reglas:
- Solo comanda `PAGADA`: el comprobante documenta un cobro existente.
- Serie por tipo: `B001` boleta, `F001` factura, `T001` ticket; correlativo por empresa y serie en `secuencias` (`B001-00000001`). Nunca `Date.now()` ni `COUNT(*)`.
- Factura exige RUC con dígito (módulo 11); boleta acepta DNI de 8; ticket no pide documento.
- IGV **derivado**: `base = total / 1.18`, `igv = total - base`; no se persiste.
- **Un comprobante por comanda**: índice único `uq_comprobantes_orden`; el servicio bloquea re-facturar una orden con comprobante `PAGADA` o `ANULADA`.
- Caja puede emitir automáticamente al cobrar (un clic); la UI tiene guard de reentrada y el índice es la última defensa ante dos cajas.
- Anulación: estado `ANULADA` + actor + fecha + motivo. La reversión de caja/stock la hacen los triggers de AYCDS-39; sin turno abierto → `DB_REVERSION_SIN_TURNO` (409).
- **SUNAT no se simula**: la UI muestra «Pendiente de OSE»; el CDR/resumen diario solo existe en el demo sin sesión.

## 4. Datos

- `comprobantes`: `tipo` (`BOLETA|FACTURA|TICKET`), `serie_numero` (único por empresa), `total`, `estado` (`PAGADA|ANULADA`), `orden_id`, `cliente_ref`, `motivo_anulacion`, `anulado_por`, `anulado_at`.
- Inmutabilidad: nace `PAGADA`; solo `PAGADA → ANULADA`; no se borra.
- Índice `uq_comp_empresa_serie` como última defensa de concurrencia.

## 5. UI y rutas

- `/app/comprobantes` → `ComprobantesPage`: lista, emite (selector de comandas `PAGADA`) y anula.
- La tabla pinta la serie; la anulación resuelve el UUID real de la fila.
- `lib/receipts-api.ts` y `lib/receipt-mapping.ts` quedan como legados solo para tests.

## 6. Pruebas

- Cobertura p4 (2026-11-20): ramas de datos, errores 400/404/409, filtros y transiciones con Prisma mockeado; sin cambios de comportamiento.

- Cobertura p3 (2026-11-20): tests de ramas de error de órdenes/SaaS/reservas/mesas y variantes de sesión en caja, comprobantes, clientes e inventario; sin cambios de comportamiento. Se amplió con RTL de páginas y flujos (estados, permisos y acciones).

- Cobertura (2026-11-20): se añadieron tests de controlador, DTO, mapper y ramas de error para subir la cobertura de Sonar; sin cambios de comportamiento.

| Suite | Archivo |
|---|---|
| Unit | `src/modules/mod_receipts/receipts.service.spec.ts` |
| e2e | `test/receipts.e2e-spec.ts` |
| DB | `test/db/comprobantes.db-spec.ts` |
| Web | `features/mod_receipts/receipts.test.ts`, `lib/receipt-mapping.test.ts` |

## 7. Deuda conocida

- Retiro de `ModulesProvider`: la vista usa hooks por módulo (`useSession`, `useLiveData`, `useWorkspaceActions` y los providers de su feature); sin cambio funcional. `useModules()` queda como hook puro de compatibilidad.

- F6c2: `ReceiptsProvider`/`useReceipts` (`features/mod_receipts/provider.tsx`) es dueño de comprobantes y contingencia SUNAT; persiste `fogoneria:receipts:v1:<tenant>`. La anulación la orquesta `ModulesProvider` (cuentas + caja) con `patchReceipt`/`addReceipt` + `reverseMovements`.
- F6c3: tests de sync entre pestañas y de cambio de tenant para el store de comprobantes.

- Metadata (2026-11-21): `features/mod_receipts/module.ts` describe la entrada de nav del registry generado; no cambia el estado.

- Paridad de módulos (2026-11-21): feature `features/mod_receipts/` y contrato `packages/contracts/src/mod_receipts.ts` con el mismo ID que el backend. El subpath antiguo queda como alias `@deprecated` durante una release.

- **Actualización (2026-11-28)**: vista unificada con filtros horizontales, modal imprimible, exportación dual Excel (`.xlsx` multi-hoja) + CSV, bloqueo de re-facturación de órdenes anuladas y validación RBAC en anulación.
- SUNAT real (OSE) fuera del piloto: no hay XML/UBL, CDR ni resumen diario.
- El listado de la UI no pagina (la API sí lo soporta).
- No hay notas de crédito: la anulación es el único camino.

## 8. Trazabilidad

- Jira: AYCDS-36 (API), AYCDS-46 p2 (UI), AYCDS-50 (acta).
- PRs: #26, #38, #39.
- Docs: [decisiones](../../docs/decisiones.md) (IGV derivado, anulación delega reversión).

## 9. Próximos pasos

1. Integración OSE con XML UBL y CDR.
2. Paginación de la tabla cuando crezca el volumen.
3. Nota de crédito si el negocio la requiere.

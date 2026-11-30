# Historial de Desarrollo — Fogonería System

> Registro técnico cronológico basado exclusivamente en los commits y diffs del repositorio Git.
>
> - **Repositorio:** `kallanka-org/fogoneria-system`
> - **Rama documentada:** `development`
> - **Corte histórico:** `ce8493c` (2026-11-11); para el estado actual ver [SESION](SESION.md) y [specs](../specs/README.md)
> - **Generado:** 2026-11-22
> - **Alcance:** 200 commits, del 2026-08-10 al 2026-11-11.

Este historial reconstruye la evolución del sistema a partir de los mensajes de commit y los cambios de archivos reales (`git log`, `git diff`). No se documentan funcionalidades que no estén respaldadas por el código.

---

## Etapa 1 — Sitio web de marketing (2026-08-10 a 2026-08-19)

> Esta etapa corresponde a un frontend previo (presentado como **AlquilaWeb**) que más adelante fue reemplazado por el sistema Turborepo. Se conserva aquí como antecedente histórico porque sus commits siguen en la rama `development`.

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-08-10 | `5e9a2ca` | Esqueleto inicial del sitio web. |
| 2026-08-10 | `499f87f` | Se agregó el apartado del flujo de compra en la landing. |
| 2026-08-10 | `5c8cf00` | Mejora de la sección de demos del portafolio. |
| 2026-08-10 | `90aa131` | Popups de login y registro. |
| 2026-08-11 | `b04c760` | Página de onboarding. |
| 2026-08-11 | `06fde0c` | Página de Términos y Servicios. |
| 2026-08-11 | `83f84aa` | Vista `ClientDashboard` del cliente. |
| 2026-08-11 | `66bfc07` | Mejora de la vista de pagos; módulos y soporte técnico. |
| 2026-08-11 | `93d244d`, `dc2f28d` | Mejoras de landing y header. |
| 2026-08-11 | `05f6aed` | Página de presentación de demos. |
| 2026-08-12 | `b47889b` | Mejora del footer. |
| 2026-08-13 | `0f17398`, `f6a8b7e` | Correcciones de sidebar y vista "Tu Servicio" del dashboard. |
| 2026-08-13 | `8ae11b7` | Catálogo de módulos. |
| 2026-08-13 | `477c9d1` | Visualización y actualización del menú del cliente. |
| 2026-08-13 | `90dccca`, `cf9521f` | Creación de tickets de soporte y solicitud de módulos personalizados. |
| 2026-08-13 | `be7dac0` | Calendario de pagos. |
| 2026-08-13 | `fe81d05` | Apartado de configuración del usuario. |
| 2026-08-13 | `6367f48` | Vista de dominio y plan. |
| 2026-08-15 | `2f2a1c6`, `8f4c990` | Carrusel de reseñas en la landing y ajustes de demos. |
| 2026-08-19 | `02c752a` | Corrección de texto en el dashboard. |

---

## Etapa 2 — Transición a monorepo Turborepo (2026-09-11)

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-09-11 | `a891020`, `79b7c3d`, `691c446` | Se introduce el sistema **Turborepo** con dos aplicaciones: `apps/web` (Next.js) y `apps/api` (NestJS), configuración de `.gitignore` y `.agents` para el equipo. |
| 2026-09-11 | `772d862`, `b5ca606` | Se integra el historial remoto y se retira el frontend previo, reemplazándolo por el monorepo local. |

**Impacto:** cambio de arquitectura. El producto pasa de un sitio de marketing a un ERP/CRM modular con frontend y backend separados dentro de un mismo repositorio.

---

## Etapa 3 — Reescritura de la experiencia del ERP (2026-09-12 a 2026-09-16)

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-09-12 | `29a582a` | Flujo de pedidos **"Por confirmar"** con resumen y generación automática de caja/comprobante. |
| 2026-09-12 | `74d78ff` | La caja queda limitada a la sucursal; el maestro de mesas se oculta al rol dueño. |
| 2026-09-12 | `c0f4fb3` | Se unifica el catálogo en **Platos** con una carta de solo lectura. |
| 2026-09-12 | `bf01738` | Se eliminan los módulos WhatsApp y Sitio con QR. |
| 2026-09-12 | `983659c` | Poda visual: se quitan buscador y notificaciones. |
| 2026-09-12 | `3e0c5d0` | Tema claro con tonos cálidos en lugar de blanco puro. |
| 2026-09-12 | `05d6911` | Sistema de memoria del agente en capas (`AGENTS.md`, `docs/`). |
| 2026-09-12 | `5dcc590` | Corrección de import de `supertest/types` incompatible con `nodenext`. |
| 2026-09-12 | `18b8932` | Navegación: sidebar en 4 grupos, vistas por rol y breadcrumb. |
| 2026-09-12 | `06e92e9` | Nombres generales y URLs de `platos` y `personal`. |
| 2026-09-12 | `35cf81e` | Confirmaciones de seguridad en el ERP; el dueño no opera mesas. |
| 2026-09-12 | `46777a6` | Bloques "Acceso rápido" e "Informes y másteres" con pestañas. |
| 2026-09-12 | `faf9a55` | Escala tipográfica 12/13/14/16/18/24 y jerarquía de hubs. |
| 2026-09-12 | `219da6d` | Consola Next 16 limpia e hidratación de tema. |
| 2026-09-16 | `32e88cb` | Reorganización del módulo **Platos**. |
| 2026-09-16 | `887978b` | Los totales se ocultan en el KDS de cocina y se muestran al mesero. |

---

## Etapa 4 — Modelo de datos y backend modular (2026-10-19 a 2026-10-21)

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-10-19 | `9ba2f09`, `c793b18` | Schema PostgreSQL inicial y configuración de **Prisma 7**. |
| 2026-10-19 | `a7f4ca0` | Migración inicial y seed de datos demo. |
| 2026-10-19 | `5a1d10c` | Operación: cuentas, persistencia, **SUNAT mock** y KDS con temporizadores. |
| 2026-10-19 | `2011366`, `38cfce6` | Documentación del modelo de datos y plan de tareas S5–S8. |
| 2026-10-20 | `3c2667e` | Backend modular NestJS: auth, tenant, catálogo y consola SaaS. |
| 2026-10-20 | `66de234` | Docker Compose con PostgreSQL local. |
| 2026-10-20 | `a81c578` | Seed demo con hash bcrypt real y RUC válido. |
| 2026-10-20 | `ff0bfe7` | Índices, **RLS**, soft-delete e inmutabilidad contable (AYCDS-62). |
| 2026-10-20 | `ac51244` | Documentación de RLS, soft-delete y códigos de error. |
| 2026-10-20 | `d3c328a`, `f0a2193` | Conexión de login, onboarding y catálogo a la API; alta pública de tenant. |
| 2026-10-20 | `da632ba`, `efc4af5` | Sesión HttpOnly firmada para RBAC de rutas. |
| 2026-10-20 | `62e6d98` | Dockerfiles, Compose y **CI**. |
| 2026-10-20 | `d6df565` | Aislamiento de tenant, **BFF** y consola SaaS real. |
| 2026-10-20 | `8a311f7` | RLS en runtime y email global. |
| 2026-10-20 | `a2b4883`, `102e2a6`, `130630d` | Endurecimiento de alta pública/login ambiguo, sincronización de modificadores e hidratación de tenant/rol cajero. |
| 2026-10-21 | `a236fa3`, `2cfc6e1`, `307c6dd` | Correcciones de logout, CSRF del BFF y cookie del token en Docker; validación de items y coherencia PLATO/COMBO; UUID RFC 4122 en el dataset demo. |
| 2026-10-21 | `f694d73` | Onboarding público a través del BFF. |

**Impacto:** se establece la base multitenant del sistema (aislamiento por fila, sesión firmada, BFF) y el backend de dominio.

---

## Etapa 5 — Mesas, órdenes y tiempo real (2026-10-28 a 2026-11-04)

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-10-28 | `518afb9` | API de **mesas y reservas** con folios por empresa (AYCDS-16). |
| 2026-10-28 | `61f916b` | Órdenes POS: resolución de precios y bloqueo de anulación tardía (AYCDS-20). |
| 2026-10-28 | `5159816` | Gateway **Socket.io** para comandas en vivo (AYCDS-14). |
| 2026-10-28 | `daf76c3`, `6e5ff32` | Cliente de API y adaptador de comandas; comandas reales en el panel del mesero y el KDS (AYCDS-25). |
| 2026-10-28 | `5364b85`, `dbb7927`, `96918a0` | Rendimiento de comandas: dataset de carga, folio fuera de la transacción y precios en lote (AYCDS-22). |
| 2026-10-29 | `9fdf346` | Mapa de mesas y agenda de reservas conectados a la API (AYCDS-26). |
| 2026-10-29 | `b2aa662`, `91dc155` | Creación de mesas en la vista agregada y mapeo estable de mesas (evita id 0). |
| 2026-11-04 | `c2ea0d6` | Vinculación de mesa con orden y permisos para cobro. |
| 2026-11-04 | `384a474` | Reconciliación en vivo de cuentas con la API y liberación de mesas. |
| 2026-11-04 | `a698310` | Integración de cobro en el panel del mesero y mapa de mesas reactivo. |

---

## Etapa 6 — Caja, KDS, comprobantes y contabilidad (2026-11-06 a 2026-11-07)

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-11-06 | `d040729` | KDS con SLA de 20 min y alerta en vivo (AYCDS-30). |
| 2026-11-06 | `3b35c2d` | Tablero KDS con contadores y SLA en vivo en cocina (AYCDS-41). |
| 2026-11-06 | `4d10aef` | Caja: turnos con arqueo, cobro con propina y estado PAGADA solo por caja (AYCDS-34). |
| 2026-11-06 | `a7f1efb` | Comprobantes: emisión con correlativo por serie y anulación (AYCDS-36). |
| 2026-11-06 | `a967049` | Rechazo de fechas imposibles en el listado de comprobantes. |
| 2026-11-06 | `b2973c0`, `c48eaf0` | Reversión financiera compensatoria al anular; la reversión de caja no devuelve la propina (AYCDS-39). |
| 2026-11-06 | `98f29a7` | Kardex automático por escandallo al entregar (AYCDS-11). |
| 2026-11-06 | `3872138` | Combos con bloqueo anti-inflación y cupones con descuento calculado en servidor (AYCDS-19). |
| 2026-11-06 | `16b8a64` | Caja del ERP conectada a la API con cobro de comandas (AYCDS-46, parte 1). |
| 2026-11-06 | `b742f65` | Gastos: cuentas por pagar con cruce a caja en efectivo (AYCDS-17). |
| 2026-11-06 | `754bea0` | CRM: segmentos derivados de visitas y puntos por consumo (AYCDS-31). |
| 2026-11-06 | `a5101fd` | RRHH: turnos, asistencia y reparto de propinas por marcación (AYCDS-33). |
| 2026-11-07 | `0f7ad42` | BI: vistas de P&L, ranking y cobros; respaldo con restore verificado (AYCDS-38). |
| 2026-11-07 | `43beac1` | BI: API de P&L, ranking y cobros por método sobre las vistas (AYCDS-35). |

---

## Etapa 7 — Cierre e integración de módulos (2026-11-10)

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-11-10 | `d08cd63` | Inventario: semáforo de stock y alertas con **webhook firmado** (AYCDS-13). |
| 2026-11-10 | `dae7fdd` | El webhook de stock lee su configuración desde `ConfigService`. |
| 2026-11-10 | `9c6eaf5` | Comprobantes contra la API con SUNAT pendiente de OSE (AYCDS-46, parte 2). |
| 2026-11-10 | `a47371d` | Los errores `DB_*` de los triggers responden 409/422 en lugar de 500 (AYCDS-39). |
| 2026-11-10 | `f86fda6` | Inventario: kardex y semáforo contra la API (AYCDS-24). |
| 2026-11-10 | `9aafbc1` | CRM: clientes, ficha y puntos contra la API (AYCDS-40). |
| 2026-11-10 | `23c6beb` | RRHH: asistencia, propinas y analíticas contra la API (AYCDS-45). |
| 2026-11-10 | `2863557` | RRHH: plan de turnos y cobros por método en analíticas (AYCDS-45). |
| 2026-11-10 | `aa6348c` | Acta de QA CT-FG-03 de caja, cobro y comprobantes (AYCDS-50). |
| 2026-11-10 | `e9407fa` | Documentación del estado real del sprint S15–S16 tras los merges. |

**Módulos de API existentes al cierre:** `audit`, `auth`, `bi`, `billing`, `cash`, `catalog`, `crm`, `expenses`, `inventory`, `onboarding`, `orders`, `pricing`, `promotions`, `realtime`, `receipts`, `reservations`, `saas`, `staff`, `tables`, `tenant`.

---

## Etapa 8 — Estabilización de la demo (2026-11-11)

| Fecha | Commit | Cambio |
| :--- | :--- | :--- |
| 2026-11-11 | `a0851ce` | El seed no inserta movimientos de caja si el turno demo está cerrado. |
| 2026-11-11 | `0473377` | Script para dejar la base limpia conservando cuentas y catálogo. |
| 2026-11-11 | `ce8493c` | Merge del PR #45 (`chore/demo-cleanup`). |

---

## Notas de arquitectura observadas

- **Monorepo:** `apps/web` (Next.js), `apps/api` (NestJS), `packages/*` (UI y configuraciones), `db/` y `docker/` para infraestructura.
- **Base de datos:** PostgreSQL 16 con Prisma 7, migraciones versionadas y seed demo.
- **Multitenencia:** aislamiento por fila (RLS) más BFF y sesión HttpOnly firmada.
- **Tiempo real:** gateway Socket.io para comandas y sincronización de mesas/cuentas.
- **Roles de demostración:** dueño/admin, super, sucursal, cocina, mesero y caja.

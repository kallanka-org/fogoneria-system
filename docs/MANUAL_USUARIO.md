# Manual de Usuario — Fogonería System

Guía práctica para el **personal de cocina y cajeros**. Explica cómo usar el sistema en el día a día, sin tecnicismos.

---

## 1. ¿Qué es Fogonería?

Fogonería es el sistema del restaurante. Desde él se toman los pedidos de las mesas, se envían a cocina, se cobra a los clientes y se emiten los comprobantes. También permite controlar productos, inventario, clientes y personal.

Cada persona entra con su propio usuario y contraseña, y solo ve las opciones de su rol.

---

## 2. Ingresar al sistema

1. Abre el navegador e ingresa a la dirección del sistema que te dio el administrador.
2. Escribe tu **correo** y **contraseña**.
3. Pulsa **Ingresar**.

Si olvidaste tu contraseña, avisa al administrador: las cuentas las gestiona él.

**Roles principales:**

| Rol | Para qué sirve |
| :--- | :--- |
| Dueño / Administrador | Ve todo el negocio y la configuración. |
| Sucursal | Administra una sede concreta. |
| **Cocina** | Ve las comandas y marca su avance. |
| **Mesero** | Toma pedidos, maneja mesas y cobra. |
| **Caja** | Cobra, cierra turnos y emite comprobantes. |

---

## 3. Para el personal de cocina

### 3.1 Pantalla de Cocina (KDS)

La pantalla **Cocina** muestra las comandas que llegan desde las mesas.

- Cada comanda aparece con sus platos y la hora en que se pidió.
- Un **temporizador** indica cuánto tiempo lleva esperando.
- Si una comanda supera el tiempo de atención (SLA de 20 minutos), se resalta y aparece una **alerta en vivo**.
- Los **precios no se muestran** en cocina: solo los ve el mesero o la caja.

### 3.2 Avance de una comanda

1. Mira la comanda nueva en el tablero.
2. Cuando empieces a prepararla, cámbiala a **En preparación**.
3. Cuando esté lista para servir, márcala como **Lista**.
4. Al entregarla, se marca como **Entregada**.

El tablero muestra **contadores** para saber de un vistazo cuántas comandas hay pendientes, en preparación y listas.

> Las comandas se actualizan solas: no hace falta recargar la página.

---

## 4. Para el personal de caja

### 4.1 Cobrar una mesa

1. Abre la pantalla **Caja**.
2. Busca la mesa o la comanda pendiente de pago.
3. Revisa el detalle: platos, cantidades y total.
4. Elige la forma de pago (por ejemplo, efectivo).
5. Si corresponde, agrega la **propina**.
6. Confirma el cobro.

Cuando el cobro se completa, la orden pasa a **PAGADA**. Solo la caja puede marcar una orden como pagada.

### 4.2 Turnos de caja y arqueo

- La caja trabaja por **turnos**. Al empezar, se abre un turno; al terminar, se cierra.
- Al cerrar el turno se hace un **arqueo**: se compara el efectivo contado con lo que el sistema registra.
- No se pueden registrar movimientos de caja si el turno está cerrado.

### 4.3 Comprobantes

- Al cobrar se puede **emitir un comprobante**.
- Cada serie lleva su propio **correlativo** (numeración consecutiva), sin saltos ni repetidos.
- Si un comprobante se emite por error, se puede **anular** desde el listado de comprobantes.
- Al anular, el sistema revierte el cobro de forma compensatoria. Ten en cuenta que **la propina no se devuelve** en esa reversión.
- El listado de comprobantes permite filtrar por fecha y rechaza fechas imposibles.

> La conexión con SUNAT está preparada pero pendiente de la OSE: por ahora los comprobantes se registran en el sistema.

### 4.4 Gastos y cuentas por pagar

- En **Gastos** se registran las cuentas por pagar del negocio.
- Si un gasto se paga en efectivo, se descuenta de la caja del turno.

---

## 5. Mesas y pedidos

### 5.1 Mapa de mesas

- La pantalla **Mesas** muestra el salón con el estado de cada mesa (libre, ocupada, etc.).
- El mapa se actualiza en vivo cuando otro usuario abre, ocupa o libera una mesa.
- Al cobrar una mesa, esta se libera automáticamente.

### 5.2 Tomar un pedido (mesero)

1. Entra a **Mesas** o al panel del **Mesero**.
2. Selecciona la mesa.
3. Agrega los platos desde la carta.
4. Si el plato tiene **modificadores** (por ejemplo, término de cocción o acompañamiento), elígelos.
5. Envía la comanda: llega directo a cocina.
6. El pedido queda **"Por confirmar"** hasta que se confirma; al confirmarse se genera el registro de caja y el comprobante correspondiente.

---

## 6. Productos, combos y precios

- **Productos → Platos:** aquí está la carta del restaurante. La carta puede consultarse en modo lectura.
- **Categorías:** agrupan los platos (por ejemplo, entradas, fondos, bebidas).
- **Modificadores:** opciones que se agregan a un plato.
- **Precios:** se administran aparte para mantener la carta ordenada.
- **Combos y promociones:** se pueden crear combos y cupones. El descuento de un cupón lo calcula el servidor, así que el precio final siempre es el correcto. Los combos tienen protección para que su precio no quede desactualizado frente a los platos que lo componen.

---

## 7. Inventario

- **Stock:** muestra la cantidad disponible de cada insumo y un **semáforo** (verde, amarillo, rojo) según el nivel.
- Cuando un insumo baja del mínimo, el sistema puede enviar una **alerta**.
- **Movimientos (kardex):** registra las entradas y salidas de insumos.
- Al entregar un plato, el sistema descuenta automáticamente los insumos según su receta (escandallo).

---

## 8. Clientes

- En **Clientes** se guarda la ficha de cada cliente.
- El sistema agrupa a los clientes en **segmentos** según sus visitas.
- Los clientes acumulan **puntos por consumo**, que pueden usarse en promociones.

---

## 9. Personal

- **Directorio:** datos del equipo.
- **Turnos:** planificación de horarios del personal.
- **Asistencia:** registro de marcaciones.
- **Propinas:** reparto de propinas según las marcaciones de asistencia.
- **Roles:** permisos de cada tipo de usuario.

---

## 10. Informes y analíticas

- La pantalla **Analíticas** reúne indicadores del negocio: resultados (P&L), ranking de platos y **cobros por método de pago**.
- Los informes se alimentan de las ventas y cobros reales registrados.

---

## 11. Configuración y soporte

- **Configuración:** datos del negocio y preferencias de la cuenta.
- **Soporte:** permite crear tickets de ayuda y solicitar módulos personalizados.

---

## 12. Preguntas frecuentes

**¿Por qué no veo los precios en cocina?**
Porque la pantalla de cocina está pensada solo para preparar pedidos. Los importes los maneja el mesero y la caja.

**¿Qué pasa si anulo un comprobante?**
El cobro se revierte en el sistema. La propina no se devuelve en esa reversión.

**¿Puedo cobrar si el turno de caja está cerrado?**
No. Primero hay que abrir un turno de caja.

**¿La pantalla de cocina se actualiza sola?**
Sí, las comandas y las mesas se actualizan en vivo.

**¿Los comprobantes ya van a SUNAT?**
La integración está preparada, pero pendiente de la OSE. Por ahora quedan registrados en el sistema.

---

## 13. Novedades 2026-11-29

- **Club por QR:** en Fidelización puedes descargar el QR de afiliación. El comensal se registra con nombre y celular, acepta la política de privacidad y no ve datos de otros clientes.
- **Inventario:** Stock permite crear insumos y ajustar entradas/salidas; Escandallos edita la receta de cada plato y recalcula su costo. Elige una sucursal concreta (no “Todas”) para escribir.
- **Personal:** Directorio, Roles y Propinas ya usan la base real. El reporte por trabajador se imputa por la fecha de cobro; el pozo diario se reparte entre los presentes.
- **Caja:** el cobro admite propina por trabajador; el comprobante se puede emitir en el mismo flujo y el sistema impide emitir dos para la misma comanda.
- **Analíticas:** además del P&L y el ranking, hay insights por hora/categoría/canal, filtros por fecha/sucursal y exportación a Excel o CSV.
- **Demo:** el seed deja solo datos maestros; las comandas, caja y comprobantes se crean al operar. Para reiniciar datos operativos usa `db:demo:clean`.

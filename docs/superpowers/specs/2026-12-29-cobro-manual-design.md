# Cobro manual de suscripciones — diseño

## Por qué
Carlos deja en pausa el cobro por Stripe y cobra a cada negocio por fuera
(transferencia, efectivo), mes a mes. Necesita, desde `/superadmin`:
elegir el plan de cada negocio, fijar la fecha en que empieza su
suscripción, registrar cada pago y ver cuándo toca el siguiente cobro.

## Objetivos
- Cambiar el plan de un negocio desde el panel (hoy sólo se puede en la BD).
- Fecha de inicio de la suscripción manual, elegida por Carlos.
- Registro de pagos con historial: periodo cubierto, monto, fecha de pago, nota.
- Estado de cobro por negocio: *Sin configurar*, *Al corriente*,
  *Por vencer* (≤ 5 días) o *Vencido*, visible en el listado.

## No objetivos
- Suspensión automática por falta de pago: Carlos decide con el botón
  de suspender que ya existe.
- Recordatorios al negocio (correo/WhatsApp), facturas o CFDI.
- Borrar el código de Stripe: queda, pero sin mostrarse al negocio.

## Enfoques considerados
- **A. Historial de pagos (elegido).** Fecha de inicio en el negocio +
  tabla de pagos. Deja rastro de quién pagó qué y cuándo, permite
  corregir un error borrando un pago y da ingresos reales.
- B. Una sola columna "pagado hasta" que avanza un mes por clic. Más
  rápido, pero sin historial ni montos y un clic de más no deja rastro.
- C. Facturas de Stripe marcadas como pagadas por fuera. Depende de
  Stripe justo cuando se quiere en pausa. Descartado.

## Diseño
**Datos** (una migración, con RLS y `grant` explícitos a `service_role`):
- `businesses.billing_start_date date null` — null = sin suscripción manual.
- `subscription_payments`: `id`, `business_id` (FK cascade), `period_start`
  y `period_end` (date), `amount numeric`, `paid_on date`, `note text`,
  `created_at`. RLS activa sin políticas para `authenticated`: sólo la
  toca el servidor con `service_role` tras comprobar rol superadmin.

**Periodos:** mensuales por aniversario desde `billing_start_date`
(inicio 31-ene → 28/29-feb → 31-mar; se ajusta al último día del mes
cuando no existe). Un pago cubre un periodo. "Pagado hasta" = fin del
periodo pagado más reciente; sin pagos, el primer cobro vence en la
fecha de inicio. Se calcula en una función pura (`lib/billing/manual.ts`)
con pruebas. El "hoy" se toma en la zona `America/Mexico_City`.

**Superadmin:**
- Listado: columnas nuevas *Pagado hasta* y *Cobro* (insignia de color).
- Ficha `/superadmin/negocios/[id]`: selector de plan, fecha de inicio,
  formulario "Registrar pago" (periodo siguiente sin pagar propuesto,
  monto = precio del plan, fecha de pago = hoy; todo editable) e
  historial con opción de borrar un pago (con confirmación).
- Métrica "MRR estimado" → "Cobrado este mes" (suma de pagos con
  `paid_on` en el mes en curso).

**Negocio (`/dashboard/suscripcion`):** se ocultan "Cambiar a Premium" y
el portal de Stripe tras un interruptor (`BILLING_MODE = "manual"` en
código). Muestra plan, límite y "Pagado hasta", más un texto para
contactar a ReservaPrimero si quiere cambiar de plan.

## Decisiones del constructor
- Al registrar el primer pago de un negocio en `trial`, pasa a `active`.
- Pagos adelantados de varios meses: se registran uno por mes.
- Textos de la UI y orden de columnas.

# Cobro manual de suscripciones — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Desde `/superadmin`, Carlos elige el plan y la fecha de inicio de cada negocio, registra sus pagos mensuales y ve quién está al corriente, por vencer o vencido. El negocio deja de ver los botones de Stripe.

**Architecture:** Una función pura (`lib/billing/manual.ts`) calcula periodos por aniversario y el estado de cobro a partir de la fecha de inicio y los pagos. Los datos viven en `businesses.billing_start_date` y en la tabla nueva `subscription_payments`, que sólo toca el servidor con `service_role` tras comprobar el rol superadmin. La UI de superadmin y la de "Mi suscripción" leen ese estado.

**Tech Stack:** Next.js 16 (App Router, server actions, `useActionState`), Supabase (Postgres + RLS), zod, shadcn/ui, QA con scripts `.mjs` + jiti.

**Spec:** `docs/superpowers/specs/2026-12-29-cobro-manual-design.md`

## Global Constraints

- Fechas como texto `YYYY-MM-DD` (columnas `date`), nunca `Date` con hora, para que no se corran por zona horaria.
- "Hoy" = fecha en `America/Mexico_City`.
- Periodos mensuales por aniversario desde `billing_start_date`; si el día no existe en el mes, el último día del mes (31-ene → 28/29-feb → 31-mar).
- `period_end` es **exclusivo**: el periodo 15-ene → 15-feb está pagado hasta el 15-feb, que es también la fecha del siguiente cobro.
- Estados: `unset` (*Sin configurar*), `current` (*Al corriente*), `due_soon` (*Por vencer*, faltan 1–5 días), `overdue` (*Vencido*, hoy ≥ fecha de cobro).
- La migración nueva incluye RLS y `grant` explícitos a `service_role` (CLAUDE.md §5, GRANTs).
- No hay staging: los QA crean negocios `qa-…` y los borran; nunca correr la suite completa ni `avisos-staff`.
- Textos de UI en español; commits en español, terminando en `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- PATH: `export PATH=/opt/homebrew/opt/node@22/bin:$PATH`.

## Review Focus

1. **Doble clic en "Registrar pago"** → no debe quedar el mismo mes pagado dos veces: índice único `(business_id, period_start)` y mensaje "Ese mes ya está registrado." (Task 2).
2. **Pago borrado por error** → el estado vuelve a calcularse sin el pago (sale de la función pura; Task 1 lo prueba quitando el último pago).
3. **Fecha de inicio en el futuro** → *Al corriente* hasta que falten 5 días, no *Vencido* (Task 1).
4. **Un negocio (rol `business_admin`) intentando leer o escribir pagos por la API** → RLS lo bloquea (Task 2).
5. **Cambiar la fecha de inicio con pagos ya registrados** → "pagado hasta" sigue saliendo de los pagos; el siguiente periodo propuesto empieza en esa fecha y termina en el siguiente aniversario de la fecha nueva (Task 1).

---

### Task 1: Cálculo de periodos y estado de cobro

**Files:**
- Create: `lib/billing/manual.ts`
- Test: `qa/cobro-manual.mjs` (sección "periodos", sin red ni BD; importa con jiti como `qa/whatsapp-twilio.mjs` en el historial: `git show f7cf328:qa/whatsapp-twilio.mjs`)

**Interfaces:**
- Produces:
  - `type ManualPayment = { period_start: string; period_end: string }`
  - `type BillingKind = "unset" | "current" | "due_soon" | "overdue"`
  - `type BillingState = { kind: BillingKind; paidUntil: string | null; dueDate: string | null; daysLeft: number | null; nextPeriod: { start: string; end: string } | null }`
  - `addMonthsAnchored(start: string, months: number): string` — mes `start + months`, día = min(día de `start`, días del mes).
  - `nextAnniversary(start: string, after: string): string` — primer `addMonthsAnchored(start, k)` estrictamente mayor que `after`.
  - `billingState(input: { startDate: string | null; payments: ManualPayment[]; today: string }): BillingState`
  - `todayInMexico(now?: Date): string`
  - `DUE_SOON_DAYS = 5`

- [ ] **Step 1: Escribir las pruebas** en `qa/cobro-manual.mjs` (usa `ok/section/summary` de `qa/lib.mjs`):

```js
section("periodos");
ok(addMonthsAnchored("2027-01-31", 1) === "2027-02-28", "31-ene + 1 = 28-feb");
ok(addMonthsAnchored("2027-01-31", 2) === "2027-03-31", "vuelve al 31 en marzo");
ok(addMonthsAnchored("2028-01-31", 1) === "2028-02-29", "bisiesto");
ok(addMonthsAnchored("2027-11-15", 2) === "2028-01-15", "cruza de año");
ok(nextAnniversary("2027-01-15", "2027-01-15") === "2027-02-15", "estrictamente después");
ok(nextAnniversary("2027-01-31", "2027-02-28") === "2027-03-31", "aniversario recortado");

section("estado");
const st = (startDate, payments, today) => billingState({ startDate, payments, today });
ok(st(null, [], "2027-01-10").kind === "unset", "sin fecha = sin configurar");
let s = st("2027-01-15", [], "2027-01-15");
ok(s.kind === "overdue" && s.dueDate === "2027-01-15" && s.paidUntil === null, "sin pagos vence en la fecha de inicio");
ok(s.nextPeriod.start === "2027-01-15" && s.nextPeriod.end === "2027-02-15", "propone el primer mes");
ok(st("2027-03-01", [], "2027-01-10").kind === "current", "inicio futuro lejano: al corriente");
ok(st("2027-01-14", [], "2027-01-10").kind === "due_soon", "faltan 4 días: por vencer");
const p1 = { period_start: "2027-01-15", period_end: "2027-02-15" };
const p2 = { period_start: "2027-02-15", period_end: "2027-03-15" };
s = st("2027-01-15", [p2, p1], "2027-02-20");
ok(s.kind === "current" && s.paidUntil === "2027-03-15" && s.daysLeft === 23, "pagado hasta el mayor period_end");
ok(s.nextPeriod.start === "2027-03-15" && s.nextPeriod.end === "2027-04-15", "siguiente mes sin pagar");
ok(st("2027-01-15", [p1], "2027-02-20").kind === "overdue", "al quitar el último pago vuelve a vencido");
s = st("2027-01-20", [p1], "2027-02-01");
ok(s.paidUntil === "2027-02-15" && s.nextPeriod.start === "2027-02-15" && s.nextPeriod.end === "2027-02-20",
  "fecha de inicio cambiada: el periodo cierra en el aniversario nuevo");
ok(/^\d{4}-\d{2}-\d{2}$/.test(todayInMexico()), "hoy como YYYY-MM-DD");
ok(todayInMexico(new Date("2027-01-01T05:00:00Z")) === "2026-12-31", "hoy en Ciudad de México, no UTC");
```

- [ ] **Step 2: Correrlas y ver que fallan**
Run: `node --env-file=.env.local qa/cobro-manual.mjs`
Expected: error de import (no existe `lib/billing/manual.ts`).

- [ ] **Step 3: Implementar `lib/billing/manual.ts`** con las firmas de arriba, sin dependencias. Aritmética de fechas en UTC sobre `YYYY-MM-DD` (`Date.UTC`), `daysLeft` = días entre `today` y `dueDate`. `dueDate = paidUntil ?? startDate`; `overdue` si `daysLeft <= 0`, `due_soon` si `<= DUE_SOON_DAYS`. `nextPeriod = { start: dueDate, end: nextAnniversary(startDate, dueDate) }`. `todayInMexico` con `Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" })`.

- [ ] **Step 4: Correr y ver que pasan**
Run: `node --env-file=.env.local qa/cobro-manual.mjs`
Expected: `N pass, 0 fail`.

- [ ] **Step 5: Commit** — `feat(cobro): cálculo de periodos y estado del cobro manual`

---

### Task 2: Datos, consultas y acciones de superadmin

**Files:**
- Create: `supabase/migrations/20261229120000_manual_billing.sql`
- Modify: `lib/supabase/database.types.ts` (columna nueva en `businesses` Row/Insert/Update; tabla `subscription_payments`)
- Create: `lib/superadmin/billing.ts` (consultas, `server-only`)
- Create: `lib/superadmin/billing-actions.ts` (`"use server"`)
- Modify: `lib/superadmin/queries.ts` (`listBusinessesForAdmin`, `getPlatformMetrics`)
- Test: `qa/cobro-manual.mjs` (sección "base de datos")

**Interfaces:**
- Consumes: `billingState`, `todayInMexico`, `ManualPayment`, `BillingState` (Task 1).
- Produces:
  - Tabla `subscription_payments(id uuid pk default gen_random_uuid(), business_id uuid not null references businesses on delete cascade, period_start date not null, period_end date not null check (period_end > period_start), amount numeric(10,2) not null check (amount >= 0), paid_on date not null, note text, created_at timestamptz not null default now())`, `unique (business_id, period_start)`, RLS activa sin políticas, `grant select, insert, update, delete … to service_role`.
  - `businesses.billing_start_date date` (null).
  - `AdminBusinessRow` gana `billing: BillingState`.
  - `getPlatformMetrics()` devuelve `collectedThisMonth: number` en lugar de `mrr`.
  - `getBusinessBilling(id: string): Promise<{ business: { id; name; slug; status; plan_id; billing_start_date }; plans: { id; name; price }[]; payments: (ManualPayment & { id: string; amount: number; paid_on: string; note: string | null })[]; state: BillingState } | null>` — pagos ordenados por `period_start` desc.
  - Acciones (todas empiezan con el `assertSuperadmin()` de `lib/superadmin/actions.ts`, que se exporta, y hacen `revalidatePath("/superadmin")` + la ficha):
    - `setBusinessPlan(businessId: string, planId: string): Promise<{ ok: boolean; error?: string }>`
    - `setBillingStartDate(_prev: FormState, fd: FormData): Promise<FormState>` — campos `business_id`, `billing_start_date` (vacío = null).
    - `registerPayment(_prev: FormState, fd: FormData): Promise<FormState>` — campos `business_id`, `period_start`, `period_end`, `amount`, `paid_on`, `note`. Exige `billing_start_date` puesta. Si el negocio está en `trial`, lo pasa a `active`. Error `23505` → `"Ese mes ya está registrado."`.
    - `deletePayment(paymentId: string): Promise<{ ok: boolean; error?: string }>`

- [ ] **Step 1: Escribir las pruebas de BD** en `qa/cobro-manual.mjs` (sección "base de datos"): crear negocio `qa-cobro-${RUN}` con `insert`, y comprobar:
  - insertar un pago con `rest` → 201; el mismo `period_start` otra vez → 409.
  - `period_end <= period_start` → 400; `amount: -1` → 400.
  - crear un usuario dueño del negocio (`createUser` + `profiles.business_id`), y con `asUser(token)`: `GET subscription_payments` devuelve `[]` y `POST` falla (401/403).
  - `deleteBusiness(slug)` → el pago desaparece (cascade). Limpiar el usuario.

- [ ] **Step 2: Correr y ver que fallan**
Run: `node --env-file=.env.local qa/cobro-manual.mjs`
Expected: la sección "base de datos" falla (no existe la tabla).

- [ ] **Step 3: Escribir la migración** con el formato de cabecera de `20261024120000_work_stations.sql` y aplicarla. **Carlos la aplica** (`npx supabase db push` o pegándola en el SQL Editor); pedírselo y esperar a que confirme.

- [ ] **Step 4: Correr y ver que pasan**
Run: `node --env-file=.env.local qa/cobro-manual.mjs`
Expected: `N pass, 0 fail`.

- [ ] **Step 5: Tipos, consultas y acciones.** Actualizar `database.types.ts` a mano siguiendo el formato existente. `listBusinessesForAdmin` lee todos los pagos (`business_id, period_start, period_end`) en una consulta y agrupa en memoria. `collectedThisMonth` = suma de `amount` con `paid_on` ≥ día 1 del mes de `todayInMexico()`. Validación con zod: fechas `/^\d{4}-\d{2}-\d{2}$/`, `period_end > period_start`, `amount` ≥ 0.

- [ ] **Step 6: Verificar**
Run: `npx tsc --noEmit && npx eslint lib/superadmin lib/billing`
Expected: sin errores.

- [ ] **Step 7: Commit** — `feat(cobro): pagos manuales y fecha de inicio por negocio`

---

### Task 3: Panel de superadmin

**Files:**
- Modify: `app/(superadmin)/superadmin/page.tsx` (columnas *Pagado hasta* y *Cobro*, nombre enlazado a la ficha, métrica "Cobrado este mes")
- Create: `app/(superadmin)/superadmin/negocios/[id]/page.tsx`
- Create: `components/superadmin/billing/billing-badge.tsx`, `plan-select.tsx`, `start-date-form.tsx`, `payment-form.tsx`, `payment-history.tsx`

**Interfaces:**
- Consumes: `AdminBusinessRow.billing`, `getPlatformMetrics().collectedThisMonth`, `getBusinessBilling`, las 4 acciones (Task 2).
- Produces: ruta `/superadmin/negocios/[id]` (404 con `notFound()` si no existe).

- [ ] **Step 1: `BillingBadge({ state }: { state: BillingState })`** — textos y colores: `unset` "Sin configurar" (gris), `current` "Al corriente" (verde, mismas clases que `active` en `STATUS_BADGE`), `due_soon` "Vence en N días" / "Vence mañana" (ámbar), `overdue` "Vencido" (rojo). Fechas mostradas con `toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })` sobre `YYYY-MM-DD + "T00:00:00Z"`.
- [ ] **Step 2: Listado** — columnas en este orden: Negocio, Estado, Plan, Pagado hasta, Cobro, Citas, acciones. Métrica `Cobrado este mes` formateada como moneda (`toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })`); el componente `Metric` acepta `value: string | number`.
- [ ] **Step 3: Ficha** — encabezado con nombre, `/slug`, estado y `BillingBadge`. Tarjetas: Plan (`PlanSelect`, `<select>` nativo que llama a `setBusinessPlan` al cambiar), Fecha de inicio (`StartDateForm`, `<input type="date">`), Registrar pago (`PaymentForm`, deshabilitado con texto "Primero elige la fecha de inicio." si no hay fecha; valores iniciales `state.nextPeriod`, precio del plan actual, `todayInMexico()`), Historial (`PaymentHistory`: periodo, monto, pagado el, nota y "Borrar" con la confirmación de dos clics de `business-status-actions.tsx`).
- [ ] **Step 4: Verificar**
Run: `npx tsc --noEmit && npx eslint app/\(superadmin\) components/superadmin && npx next build`
Expected: sin errores. Luego `npm run dev` y, como superadmin, en un negocio `qa-…` creado a mano: fijar fecha, registrar pago, ver la insignia y "Pagado hasta" en el listado, borrar el pago, cambiar de plan. Borrar el negocio de prueba al final.
- [ ] **Step 5: Commit** — `feat(superadmin): ficha de negocio con plan, fecha de inicio y pagos`

---

### Task 4: "Mi suscripción" en modo manual + documentación

**Files:**
- Create: `lib/billing/mode.ts` — `export const BILLING_MODE: "manual" | "stripe" = "manual";`
- Modify: `app/(admin)/dashboard/suscripcion/page.tsx`
- Create: `components/billing/manual-subscription-panel.tsx`
- Modify: `CLAUDE.md` (§9 y línea de Stripe del roadmap), `DEPLOY.md` (§4: Stripe en pausa)

**Interfaces:**
- Consumes: `billingState`, `todayInMexico` (Task 1); lee `billing_start_date` y los pagos del propio negocio con `createAdminClient()` tras `getMyBusiness()`.
- Produces: nada que usen otras tareas.

- [ ] **Step 1: Página** — si `BILLING_MODE === "manual"` renderiza `ManualSubscriptionPanel({ planName, monthlyLimit, paidUntil })`; si no, el `SubscriptionPanel` actual sin cambios.
- [ ] **Step 2: Panel manual** — título `Plan {planName}`, el mismo texto de límite que `SubscriptionPanel`, "Pagado hasta el {fecha larga}." cuando haya `paidUntil`, y "Para cambiar de plan o hacer tu pago, contacta a ReservaPrimero." Sin botones.
- [ ] **Step 3: Docs** — CLAUDE.md §9: cobro manual activo (`BILLING_MODE`), Stripe en pausa con el código conservado, tabla `subscription_payments` y `billing_start_date` en §5. DEPLOY.md §4: nota de que Stripe está en pausa.
- [ ] **Step 4: Verificar**
Run: `npx tsc --noEmit && npx eslint && npx next build`
Expected: sin errores. En `npm run dev`, como admin de wizekod, `/dashboard/suscripcion` no muestra botones de Stripe.
- [ ] **Step 5: Commit** — `feat(suscripcion): el negocio ve su plan y hasta cuándo pagó; Stripe en pausa`

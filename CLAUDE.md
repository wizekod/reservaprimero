# ReservaPrimero — Plan Maestro del Proyecto

> Este documento es el contexto de referencia para Claude Code. Contiene la visión del producto, la arquitectura, el modelo de datos, las features y el roadmap por fases. Está pensado para vivir como `CLAUDE.md` en la raíz del repo.

## 1. Visión general

**ReservaPrimero** es un SaaS de agendamiento de citas/turnos para negocios de servicios (barberías, salones de belleza, spas, consultorios médicos, estudios de tatuajes, gimnasios/yoga, talleres, profesionales independientes, etc.), inspirado en [reservasimple.com](https://www.reservasimple.com).

Cada negocio obtiene una página pública de reservas en `reservaprimero.com/{slug}` (ej. `reservaprimero.com/barberiajuanito`) donde sus clientes finales eligen servicio, staff y horario, sin necesidad de crear cuenta ni descargar una app.

Carlos (dueño del SaaS) cobra una **suscripción mensual a cada negocio** vía Stripe. Los negocios, por ahora, cobran a sus propios clientes **en efectivo o por transferencia** (fuera de la plataforma) — no hay pagos en línea al cliente final en esta versión.

## 2. Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend/Backend | Next.js (App Router) |
| Base de datos + Auth | Supabase (Postgres + Supabase Auth + RLS) |
| UI | shadcn/ui + Tailwind |
| Pagos (SaaS → negocio) | Stripe (Subscriptions + Billing Portal, **no** Stripe Connect) |
| Email transaccional | Resend (o Postmark como alternativa) |
| WhatsApp | Meta WhatsApp Cloud API directa (sin intermediario; antes Twilio) |
| Hosting | Vercel |
| Repo | GitHub |
| Dominio/DNS | Cloudflare → `reservaprimero.com` apuntando a Vercel |
| Jobs programados | pg_cron + pg_net en Supabase → `/api/cron/reminders` (Vercel Hobby sólo admite crons diarios) |
| Anti-spam | Cloudflare Turnstile + rate limiting en API routes |

## 3. Arquitectura multi-tenant

Multi-tenancy **por path**, no por subdominio: `reservaprimero.com/{slug}`.

- `slug` es único por negocio, editable por el admin del negocio (con validación de disponibilidad).
- Lista de slugs reservados que NO pueden usarse como nombre de negocio (para no chocar con rutas del sistema):
  `admin, superadmin, staff, api, auth, login, signup, registro, dashboard, precios, pricing, terminos, privacidad, about, nosotros, soporte, help, cron, webhooks`
- Todas las rutas de negocio se resuelven con un segmento dinámico `app/[slug]/page.tsx` para la página pública de reserva.
- Aislamiento de datos entre negocios mediante `business_id` en cada tabla + **Row Level Security (RLS)** en Supabase (no solo lógica de aplicación).

## 4. Roles y permisos

| Rol | Alcance | Descripción |
|---|---|---|
| **Superadmin** | Global | Carlos. Ve/gestiona todos los negocios, planes, suscripciones, métricas de la plataforma. Puede suspender/activar cuentas. |
| **Admin de negocio** | Su negocio | Dueño/gerente del negocio. CRUD de servicios, staff, horarios, configuración del negocio, ve todas las citas de su negocio, gestiona su suscripción (Billing Portal). |
| **Staff** | Sus propias citas (+ permisos) | Miembro del equipo. Por defecto ve y gestiona únicamente las citas asignadas a él/ella (puede marcar no-show/cancelada). El admin le amplía el acceso con permisos por persona (ver abajo). |
| **Cliente final (público)** | Sin cuenta | Accede al link público, agenda sin login. Recibe confirmación y recordatorios. Puede cancelar/reagendar vía link con token (sin password). |

**Permisos del staff** (columnas de `staff_members`, ficha de cada profesional → "Permisos", con plantillas Básico / Profesional / Recepción): ver la agenda de todo el equipo, crear citas (no / sólo para sí / cualquiera), cambiar estado de citas de otros, sección Clientes (no / los suyos / todos), crear y editar clientes, ver teléfono y correo. Se aplican en la RLS (`current_staff()`, `can_read_customer()`); el teléfono y el correo sólo se leen por la vista `customer_contacts`, que los oculta sin permiso. Borrar clientes, historia clínica, configuración, servicios, staff y suscripción siguen siendo sólo del admin.

Tabla `profiles` (extiende `auth.users` de Supabase) con columna `role` (`superadmin` | `business_admin` | `staff`) + relación a `business_id` cuando aplique (un usuario admin/staff pertenece a un negocio; superadmin no pertenece a ninguno).

## 5. Modelo de datos (Supabase / Postgres)

Tablas principales (nombres sugeridos, ajustables):

- **`profiles`** — id (=auth.users.id), role, full_name, phone, business_id (nullable), avatar_url, created_at
- **`businesses`** — id, slug (unique), name, timezone, logo_path, brand_color, phone, address, status (`active`/`suspended`/`trial`), plan_id, stripe_customer_id, stripe_subscription_id, subscription_status, trial_ends_at, billing_start_date, created_at
- **`subscription_payments`** — id, business_id, period_start, period_end (exclusivo), amount, paid_on, note, created_at — cobro manual, un renglón por mes pagado
- **`subscription_plans`** — id, name (`Free`, `Premium`, etc.), stripe_price_id, monthly_booking_limit (null = ilimitado), price, features (jsonb)
- **`services`** — id, business_id, name, description, duration_minutes, price, color, **image_path**, active, buffer_minutes (opcional)
- **`staff_members`** — id, business_id, profile_id, display_name, active, invited_email, **color**, **avatar_path**
- **`staff_services`** — (tabla puente) staff_member_id, service_id — qué servicios puede realizar cada staff
- **`availability_rules`** — id, staff_member_id, day_of_week (0-6), start_time, end_time — horario semanal recurrente
- **`availability_exceptions`** — id, staff_member_id, date, is_closed, start_time, end_time — feriados, días libres, horario especial
- **`customers`** — id, business_id, name, phone, **phone_key**, email, created_at — CRM ligero por negocio
- **`customer_notes`** — id, business_id, customer_id, appointment_id, author_id, body, pinned, created_at — historia clínica. Tabla aparte y no columna de `customers` porque el staff lee la ficha del cliente y la RLS filtra filas, no columnas
- **`appointments`** — id, business_id, service_id, staff_member_id, customer_id, start_at (timestamptz), end_at, status (`confirmed`/`cancelled`/`no_show`), cancel_token, notes, created_at
- **`notifications_log`** — id, appointment_id, channel (`email`/`whatsapp`), type (`confirmation`/`reminder`/`cancellation`), **recipient** (`customer`/`business`/`staff`), status, sent_at
- **`daily_digest_log`** — id, business_id, staff_member_id (null = dueño), local_date, sent_at — idempotencia del resumen diario, que no cabe en `notifications_log` porque agrupa N citas

**Identidad del cliente**: el teléfono. `customers.phone_key` guarda la forma E.164 y la calcula un trigger a partir de `businesses.phone_country_code` (deducido de la zona horaria). Índice único parcial `(business_id, phone_key)`. El find-or-create vive en el RPC `upsert_customer`, no en TypeScript.

**Imágenes**: bucket público `media` en Supabase Storage, ruta `{business_id}/{staff|services|logos}/{uuid}.ext`. Se guarda la ruta, no la URL. Subida directa desde el navegador (la política de `storage.objects` es el control real) con reescalado previo en canvas.

**RLS**: políticas por `business_id = auth.jwt() -> business_id` para admin/staff; staff limitado además a `staff_member_id = auth.uid()`; superadmin con política que hace bypass (rol especial o uso de `service_role` en rutas server-side protegidas).

**Estaciones de trabajo** (sillones, camillas, cabinas): `businesses.station_count` (null = sin límite) y `services.uses_station`. No hay más citas a la vez que estaciones entre los servicios que ocupan una, contando su limpieza (`buffer_minutes`). Lo aplica `computeAvailability` (horario sin estación = tachado en la página pública) y, como red de seguridad ante reservas simultáneas, el trigger `guard_station_capacity` (advisory lock por negocio, error `RP409`). El admin puede agendar por encima del límite desde Nueva reserva tras confirmar; queda marcado en `appointments.station_override`, que sólo escribe el servidor.

**GRANTs en migraciones**: desde el 30-oct-2026 Supabase no da acceso automático por la Data API a tablas nuevas de `public`. Toda migración que cree una tabla o vista incluye sus `grant` explícitos para `service_role` (y `authenticated`/`anon` si aplica), junto con su RLS.

**Prevención de doble-booking**: al crear una cita, validar server-side (no solo en UI) que no exista solapamiento para ese `staff_member_id` en ese rango de tiempo — usar un constraint de exclusión en Postgres (`EXCLUDE USING gist`) o una transacción con lock, no confiar solo en la validación del cliente.

## 6. Flujos clave

### Flujo de reserva (cliente público, `/{slug}`)
1. Elige servicio.
2. Elige staff (o "cualquiera disponible").
3. Ve horarios disponibles calculados en tiempo real (según horario del staff, citas ya tomadas, duración del servicio + buffer).
4. Ingresa nombre, teléfono, email.
5. Confirma → se crea la cita (`pending` o `confirmed` según config del negocio) → se disparan notificaciones (email + WhatsApp) al cliente y notificación interna al negocio.
6. El cliente recibe un link único (token) para cancelar o reagendar sin necesidad de cuenta.

### Flujo admin de negocio
- Dashboard con calendario de todas las citas del negocio (día/semana).
- CRUD de servicios, staff, horarios.
- Configuración del negocio: nombre, slug, logo, zona horaria, política de cancelación, ventana mínima de anticipación para reservar.
- Ver/gestionar su suscripción (redirección a Stripe Billing Portal).

### Flujo staff
- Ve solo sus propias citas (día/semana).
- Marca cita como no-show o cancelada.

### Flujo superadmin
- Listado de todos los negocios con estado (activo/suspendido/trial) y plan.
- Activar/suspender negocios manualmente.
- Métricas globales: total de negocios, MRR estimado (vía Stripe), citas totales en la plataforma.
- Gestión de los planes de suscripción (nombre, precio, límite de reservas).

## 7. Features — paridad con ReservaSimple, organizadas por fase

Esta es la lista completa de lo que hace ReservaSimple hoy. Tú decides qué mover entre fases o cortar por completo — están marcadas con mi recomendación inicial.

### Fase 1 — MVP (lanzamiento)
| Feature | Notas |
|---|---|
| Auth con 3 roles (Supabase Auth) | superadmin / admin negocio / staff |
| Página pública de reserva por negocio (`/slug`) | sin cuenta, sin app |
| Selección de servicio, staff y horario | con cálculo de disponibilidad real |
| Múltiples servicios (duración y precio configurables) | |
| Múltiples profesionales/staff, cada uno con su propio horario | |
| Múltiples "calendarios" (por staff) | |
| Dashboard admin: gestión de citas, servicios, staff, horarios | |
| Dashboard staff: solo sus citas | |
| Dashboard superadmin: negocios, planes, activar/suspender | |
| Notificaciones por **email** (confirmación + recordatorios) | Resend |
| Notificaciones por **WhatsApp** (confirmación + hasta 3 recordatorios) | Meta WhatsApp Cloud API |
| Cancelación/reagendado por el cliente vía link con token | sin login |
| Suscripciones SaaS con Stripe (plan Free limitado + Premium ilimitado) | Checkout + Billing Portal + webhooks |
| Protección anti-spam en el formulario de reserva | Cloudflare Turnstile + rate limiting |
| Deploy en Vercel + dominio `reservaprimero.com` | |

### Fase 2 — Mejoras post-lanzamiento
| Feature | Notas |
|---|---|
| Sincronización con Google Calendar | OAuth por staff (ver disponibilidad externa) + botón "agregar a mi calendario" para el cliente |
| Estadísticas y reportes | citas totales, facturación estimada, servicios más pedidos, tasa de asistencia |
| ~~CRM ligero de clientes~~ ✅ | historial de citas, historia clínica por cliente, identidad por teléfono |
| Widget embebible (botón / iFrame) para sitios externos | WordPress, Wix, sitio propio, etc. |
| Notificación interna al negocio vía Discord/Slack webhook | equivalente a lo que hace ReservaSimple con Discord |
| Reservas grupales / clases (ej. yoga, clases grupales) | si aplica a tus verticales objetivo |

### Fase 3 — Avanzado / opcional
| Feature | Notas |
|---|---|
| Cobro a clientes finales (seña o pago completo) | Stripe Connect (marketplace) — **descartado por ahora** según tu decisión, documentado para el futuro |
| Múltiples sucursales por negocio | |
| Programa de fidelización / promociones | |
| Multi-idioma | |
| Directorio público de negocios en `reservaprimero.com` | tipo marketplace |
| App nativa / PWA | tu perfil ya es iOS/Swift — podría ser un proyecto aparte más adelante |

## 8. Sistema de notificaciones (Email + WhatsApp)

- **Email**: Resend. Templates para confirmación, recordatorio y cancelación.
- **WhatsApp**: Cloud API de Meta, directa y sin intermediario (se descartó Twilio por su comisión por mensaje). Un único número de ReservaPrimero para todos los negocios; un número por negocio exigiría ser Tech Provider + Embedded Signup (Fase 3). Los mensajes que inicia el negocio sólo pueden ser plantillas aprobadas (`cita_confirmada`, `cita_reagendada`, `cita_recordatorio`, `cita_cancelada`, categoría Utility; texto en DEPLOY.md). El destinatario sale de `customers.phone_key` (E.164).
- **Recordatorios programados**: pg_cron en Supabase llama cada 30 min a `/api/cron/reminders` (no Vercel Cron: en Hobby sólo hay crons diarios y uno más frecuente bloquea el despliegue) que revisa citas próximas y dispara recordatorios según reglas configurables (ej. 24h antes, 2h antes).
- Registrar cada envío en `notifications_log` para trazabilidad y para evitar duplicados/reintentos.
- **Avisos al equipo** (dueño y staff): correo + **push web** (Web Push con VAPID, `lib/notifications/push.ts`), nunca WhatsApp — el push no cuesta por mensaje. Una fila de `push_subscriptions` por dispositivo; se activa en Mi cuenta. El panel es una web app instalable (`public/app.webmanifest`, `public/sw.js`), sólo en paneles y login, no en las páginas públicas de reserva. En iPhone requiere agregarla a la pantalla de inicio (iOS 16.4+).

## 9. Suscripciones y cobros (SaaS al negocio)

**Ahora: cobro manual** (`BILLING_MODE = "manual"` en `lib/billing/mode.ts`; Stripe en pausa, su código se conserva). Carlos cobra por fuera (transferencia/efectivo) y lo lleva en `/superadmin/negocios/[id]`: elige el plan, la fecha de inicio (`businesses.billing_start_date`) y registra cada mes pagado en `subscription_payments` (sólo `service_role`; `period_end` exclusivo, único por `(business_id, period_start)`). Los periodos van por aniversario desde la fecha de inicio (31-ene → 28/29-feb → 31-mar) y el estado (*Al corriente* / *Por vencer* ≤ 5 días / *Vencido*) lo calcula `lib/billing/manual.ts` con "hoy" en `America/Mexico_City`. No hay suspensión automática: Carlos suspende a mano. El negocio ve su plan y hasta cuándo pagó en "Mi suscripción", sin botones de Stripe.

**Stripe (en pausa):**
- Stripe **Subscriptions** estándar (no Connect, ya que el pago es del negocio hacia ti, no hacia clientes finales).
- Al menos 2 planes: `Free` (límite de reservas/mes, ej. 30) y `Premium` (ilimitado + features avanzadas de Fase 2).
- Stripe Checkout para alta/upgrade de plan.
- Stripe Customer Portal para que el admin del negocio gestione método de pago/cancelación.
- Webhook (`/api/webhooks/stripe`) que sincroniza `subscription_status`, `plan_id` y `stripe_subscription_id` en la tabla `businesses`.
- Enforcement del límite del plan Free: al crear una cita, contar reservas del mes vigente y bloquear si excede el límite (mostrar upsell a Premium).

## 10. Seguridad y anti-spam

- Cloudflare Turnstile en el formulario público de reserva.
- Rate limiting por IP en el API route de creación de citas.
- Validaciones server-side siempre (nunca confiar solo en el cliente): disponibilidad real, límites de plan, formato de teléfono/email.
- RLS en Supabase como capa de seguridad de datos, no solo la lógica de la app.
- Tokens de cancelación/reagendado firmados y de un solo uso o con expiración.

## 11. Estructura sugerida del proyecto (Next.js App Router)

```
app/
  (marketing)/            → landing de reservaprimero.com, precios, registro de negocio
  [slug]/                 → página pública de reserva de cada negocio
  (admin)/dashboard/      → panel del admin de negocio (protegido)
  (staff)/dashboard/      → panel de staff (protegido)
  (superadmin)/dashboard/ → panel de superadmin (protegido)
  api/
    webhooks/stripe/
    webhooks/whatsapp/    → (opcional, respuestas entrantes)
    cron/reminders/
    appointments/
lib/
  supabase/               → clients (server/client), helpers RLS
  stripe/
  notifications/          → email + whatsapp senders
  availability/           → cálculo de horarios disponibles
components/
  ui/                     → shadcn
  booking/
  dashboard/
```

## 12. Infraestructura y deploy

1. Repo en GitHub, conectado a Vercel (deploy automático por rama/PR).
2. Proyecto Supabase (Postgres + Auth + RLS).
3. DNS: en Cloudflare, apuntar `reservaprimero.com` (A/CNAME) hacia Vercel; agregar el dominio en el proyecto de Vercel.
4. Entornos: `development` (local, Supabase local o proyecto de staging), `production`.
5. Variables de entorno configuradas en Vercel (ver sección 13).

## 13. Variables de entorno necesarias

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

RESEND_API_KEY=

WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_TEMPLATE_LANG=es
WHATSAPP_WEBHOOK_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=

NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=https://reservaprimero.com

NEXT_PUBLIC_APP_URL=https://reservaprimero.com
CRON_SECRET=
```

## 14. Roadmap de desarrollo (checklist por fases para Claude Code)

### Fase 0 — Setup
- [X] Inicializar proyecto Next.js (App Router, TypeScript, Tailwind, shadcn/ui)
- [~] Configurar proyecto Supabase + conectar CLI — scaffold `supabase/` + `config.toml` listos; falta `supabase link` + `db push` contra el proyecto hosted de Carlos
- [X] Definir esquema de base de datos (migraciones SQL) según sección 5
- [X] Configurar RLS policies por tabla
- [~] Configurar Vercel + GitHub + variables de entorno — `.env.example` completo; falta crear repo GitHub, conectar a Vercel y pegar env vars (acciones de Carlos)

### Fase 1 — MVP
- [X] Auth (Supabase Auth) + tabla `profiles` + middleware de roles — `proxy.ts` (Next 16), DAL `requireRole`, login/registro/logout/recuperar contraseña (`/recuperar` → enlace → `/auth/definir-clave`), "Mi cuenta" para los tres roles (nombre, correo con doble confirmación y contraseña, ambos pidiendo la actual; en `/dashboard/configuracion`, `/staff/cuenta` y `/superadmin/cuenta`), paneles `/dashboard` `/staff` `/superadmin`. Rutas: prefijo por rol.
- [X] CRUD negocios (alta de negocio + slug único) — `/onboarding` (crea `businesses` + enlaza `profiles.business_id` con service_role), `/dashboard/configuracion` (editar datos vía RLS), validación de slug en vivo. Nota: nuevos negocios entran como `trial` (14 días, plan Free) — ajustable en `lib/businesses/constants.ts`.
- [X] CRUD servicios por negocio — `/dashboard/servicios` (+ `/nuevo`, `/[id]`): listar/crear/editar/activar-desactivar/eliminar vía RLS `services_admin_write`.
- [X] CRUD staff + horarios (`availability_rules`, `availability_exceptions`) — `/dashboard/staff` (CRUD + `staff_services` + invitación por email → rol `staff` + panel; el admin cambia el correo de acceso y la contraseña de su staff, que cierra sus sesiones) y `/dashboard/staff/[id]/horario` (franjas semanales + excepciones).
- [X] Lógica de cálculo de disponibilidad (sin doble-booking, con constraint en DB) — `lib/availability/` (`computeAvailability` puro + `getSlots` server-side). Constraint `EXCLUDE gist` desde Fase 0. Parámetros por negocio en Configuración (antelación, horizonte, intervalo).
- [X] Página pública de reserva `/[slug]` — flujo completo + `createBooking` server-side (revalidación, find-or-create customer, cancel_token, `auto_confirm_bookings`, rate limit, Turnstile, notificaciones, límite plan Free).
- [X] Cancelación/reagendado vía token sin login — `/reservas/[token]`: ver / cancelar / reagendar respetando `cancellation_notice_hours`; el `cancel_token` rota al reagendar.
- [X] Dashboard admin de negocio — sidebar responsivo (cajón en móvil) con: Inicio · Nueva Reserva · Calendario (rejilla horaria día/semana + mes) · Estadísticas · Servicios · Staff · Bloquear horario · Mi suscripción · Configuración. Sin MercadoPago/Extras/Transferencias por decisión de Carlos.
- [X] Dashboard staff (solo sus citas) — `/staff` reusa la agenda (día/semana); RLS limita a las citas del propio staff, que puede marcar no asistió o cancelada. Con permisos del admin: agenda del equipo, `/staff/nueva-reserva`, `/staff/clientes` (mismas pantallas que el admin).
- [X] Dashboard superadmin (negocios, activar/suspender, planes) — `/superadmin` (métricas + tabla de negocios + suspender/reactivar + borrar: sólo suspendidos, escribiendo el slug; cancela Stripe, borra imágenes, datos en cascada y las cuentas de dueño y staff) y `/superadmin/planes` (editar planes). MRR vía Stripe queda para el bloque de Stripe.
- [~] Integración email (Resend) — confirmación + recordatorios — código completo en modo protegido (no-op sin `RESEND_API_KEY`); enganchado a reserva/confirmación/cancelación/reagendado/recordatorio. Falta pegar credenciales.
- [~] Integración WhatsApp (Meta Cloud API) — confirmación + reagendado + recordatorios + cancelación con plantillas — código completo en modo protegido; solo se envía si el plan incluye la feature. Falta alta en Meta, token permanente y aprobar las 4 plantillas (DEPLOY.md §6).
- [~] Recordatorios programados — `app/api/cron/reminders` (24h y 2h antes + resumen diario), protegido por `CRON_SECRET`. Lo dispara pg_cron cada 30 min (migración `reminders_pg_cron`); falta aplicar la migración y cargar `app_url` + `cron_secret` en Vault (DEPLOY.md §5).
- [X] Cobro manual de suscripciones — `/superadmin/negocios/[id]` (plan, fecha de inicio, pagos e historial; estado de cobro en el listado; métrica "Cobrado este mes").
- [~] Stripe Subscriptions (Checkout, Billing Portal, webhook, enforcement de límite Free) — **en pausa** (`BILLING_MODE`); código completo en modo protegido: checkout/portal/webhook + límite del plan Free ACTIVO. Falta pegar claves de Stripe y el price_id de Premium (en /superadmin/planes).
- [~] Anti-spam (Turnstile + rate limiting) — rate limiting en memoria activo; Turnstile en modo protegido (widget + verify, no-op sin claves). Falta pegar claves de Cloudflare.
- [~] QA end-to-end + deploy a producción — suite E2E (15 scripts, ~228 checks) en verde contra Supabase real; typecheck/lint/build ok. Deploy y activación de servicios: ver DEPLOY.md (acciones de Carlos en Vercel/Stripe/Resend/Meta/Cloudflare).

### Fase 2
- [ ] Google Calendar sync (OAuth por staff)
- [~] Estadísticas/reportes en dashboard admin — versión básica ya en `/dashboard/estadisticas` (citas por estado, facturación estimada, top servicios, tasa de asistencia). Faltan gráficos y comparativas.
- [X] CRM ligero de clientes — `/dashboard/clientes` (listado con buscador por nombre o sufijo de teléfono, alta manual, ficha con datos + historia clínica + historial de citas). El teléfono identifica al cliente: un mismo número escrito de tres formas es una sola ficha. La historia clínica (`customer_notes`) sólo la ve el admin del negocio, ni el staff ni el superadmin.
- [X] Color y foto por profesional; imagen por servicio — color en el calendario (relleno = profesional, franja = estado) y subida real a Supabase Storage.
- [X] Avisos al equipo — resumen diario de agenda + aviso de cita nueva/cancelada/reagendada, por correo y por push web (web app instalable; activación por dispositivo en Mi cuenta). Correo en modo protegido sin `RESEND_API_KEY`; push sin llaves VAPID.
- [ ] Widget embebible
- [ ] Webhook Discord/Slack para notificación interna

### Fase 3 (opcional, evaluar más adelante)
- [ ] Stripe Connect para cobro a clientes finales
- [ ] Multi-sucursal
- [ ] Directorio público / marketplace

## 15. Cómo usar este documento con Claude Code

1. Coloca este archivo como `CLAUDE.md` en la raíz del repo — Claude Code lo carga automáticamente como contexto del proyecto.
2. Antes de arrancar, revisa la sección 7 y tacha/mueve lo que quieras excluir o reordenar.
3. Pide a Claude Code que trabaje **fase por fase** (empezando por Fase 0 y Fase 1), no todo de una vez — así puedes revisar y probar cada bloque antes de avanzar.
4. Cuando cambie algo del alcance (features cortadas, cambios de stack), actualiza este documento primero — es la fuente de verdad del proyecto.

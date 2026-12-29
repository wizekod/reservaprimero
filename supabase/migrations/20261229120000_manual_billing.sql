-- ═══════════════════════════════════════════════════════════════════════════
-- Cobro manual de suscripciones (Stripe en pausa).
--
--   businesses.billing_start_date   inicio de la suscripción manual; los
--                                   periodos van por aniversario desde aquí.
--                                   null = sin suscripción manual.
--   subscription_payments           un renglón por mes pagado. period_end es
--                                   exclusivo (15-ene → 15-feb).
--
-- Sólo las toca el servidor con service_role tras comprobar que quien llama
-- es superadmin: la tabla tiene RLS sin políticas y sin permisos para
-- anon/authenticated, y billing_start_date entra en el trigger que protege
-- las columnas de estado/facturación del negocio.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.businesses
  add column if not exists billing_start_date date;

create table if not exists public.subscription_payments (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  period_start date not null,
  period_end   date not null,
  amount       numeric(10, 2) not null,
  paid_on      date not null,
  note         text,
  created_at   timestamptz not null default now(),
  constraint subscription_payments_period_chk check (period_end > period_start),
  constraint subscription_payments_amount_chk check (amount >= 0),
  -- Un doble clic no deja el mismo mes pagado dos veces.
  constraint subscription_payments_period_uniq unique (business_id, period_start)
);

create index if not exists subscription_payments_paid_on_idx
  on public.subscription_payments (paid_on);

alter table public.subscription_payments enable row level security;

revoke all on public.subscription_payments from anon, authenticated;
grant select, insert, update, delete on public.subscription_payments to service_role;

-- ── billing_start_date sólo server-side ────────────────────────────────────
create or replace function public.guard_business_privileged_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_server_role() then
    return new;
  end if;
  if new.status              is distinct from old.status
  or new.plan_id             is distinct from old.plan_id
  or new.stripe_customer_id  is distinct from old.stripe_customer_id
  or new.stripe_subscription_id is distinct from old.stripe_subscription_id
  or new.subscription_status is distinct from old.subscription_status
  or new.trial_ends_at       is distinct from old.trial_ends_at
  or new.billing_start_date  is distinct from old.billing_start_date then
    raise exception 'businesses: columnas de estado/facturación sólo se modifican server-side'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

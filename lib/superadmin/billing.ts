import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";
import {
  billingState,
  todayInMexico,
  type BillingState,
  type ManualPayment,
} from "@/lib/billing/manual";
import type { BusinessStatus } from "@/lib/supabase/database.types";

export type PaymentRow = ManualPayment & {
  id: string;
  amount: number;
  paid_on: string;
  note: string | null;
};

export type BusinessBilling = {
  business: {
    id: string;
    name: string;
    slug: string;
    status: BusinessStatus;
    plan_id: string | null;
    billing_start_date: string | null;
  };
  plans: { id: string; name: string; price: number }[];
  payments: PaymentRow[];
  state: BillingState;
};

/** Ficha de cobro de un negocio para /superadmin/negocios/[id]. */
export async function getBusinessBilling(
  id: string,
): Promise<BusinessBilling | null> {
  const admin = createAdminClient();
  const [{ data: business }, { data: plans }, { data: payments }] =
    await Promise.all([
      admin
        .from("businesses")
        .select("id, name, slug, status, plan_id, billing_start_date")
        .eq("id", id)
        .maybeSingle(),
      admin.from("subscription_plans").select("id, name, price").order("price"),
      admin
        .from("subscription_payments")
        .select("id, period_start, period_end, amount, paid_on, note")
        .eq("business_id", id)
        .order("period_start", { ascending: false }),
    ]);
  if (!business) return null;

  const rows = (payments ?? []).map((p) => ({
    ...p,
    amount: Number(p.amount),
  }));
  return {
    business,
    plans: (plans ?? []).map((p) => ({ ...p, price: Number(p.price) })),
    payments: rows,
    state: billingState({
      startDate: business.billing_start_date,
      payments: rows,
      today: todayInMexico(),
    }),
  };
}

/** Estado de cobro de varios negocios; los pagos se leen por páginas. */
export async function billingStates(
  businesses: { id: string; billing_start_date: string | null }[],
): Promise<Map<string, BillingState>> {
  const admin = createAdminClient();
  const data = await fetchAllPages((from, to) =>
    admin
      .from("subscription_payments")
      .select("business_id, period_start, period_end")
      .order("id")
      .range(from, to),
  );

  const byBusiness = new Map<string, ManualPayment[]>();
  for (const p of data) {
    const list = byBusiness.get(p.business_id) ?? [];
    list.push(p);
    byBusiness.set(p.business_id, list);
  }

  const today = todayInMexico();
  return new Map(
    businesses.map((b) => [
      b.id,
      billingState({
        startDate: b.billing_start_date,
        payments: byBusiness.get(b.id) ?? [],
        today,
      }),
    ]),
  );
}

/** Suma de lo cobrado en el mes en curso (fecha de pago en CDMX). */
export async function collectedThisMonth(): Promise<number> {
  const admin = createAdminClient();
  const firstOfMonth = `${todayInMexico().slice(0, 7)}-01`;
  const { data } = await admin
    .from("subscription_payments")
    .select("amount")
    .gte("paid_on", firstOfMonth);
  return (data ?? []).reduce((sum, p) => sum + Number(p.amount), 0);
}

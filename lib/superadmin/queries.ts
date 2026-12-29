import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { BusinessStatus } from "@/lib/supabase/database.types";
import type { BillingState } from "@/lib/billing/manual";
import { billingStates, collectedThisMonth } from "@/lib/superadmin/billing";

export type AdminBusinessRow = {
  id: string;
  name: string;
  slug: string;
  status: BusinessStatus;
  planName: string | null;
  subscriptionStatus: string | null;
  trialEndsAt: string | null;
  createdAt: string;
  appointmentCount: number;
  billing: BillingState;
};

export async function listBusinessesForAdmin(): Promise<AdminBusinessRow[]> {
  const admin = createAdminClient();

  const [{ data: businesses }, { data: plans }] = await Promise.all([
    admin
      .from("businesses")
      .select(
        "id, name, slug, status, plan_id, subscription_status, trial_ends_at, billing_start_date, created_at",
      )
      .order("created_at", { ascending: false }),
    admin.from("subscription_plans").select("id, name"),
  ]);

  const planName = new Map((plans ?? []).map((p) => [p.id, p.name]));

  const rows = businesses ?? [];
  const [states, counts] = await Promise.all([
    billingStates(rows),
    Promise.all(
      rows.map(async (b) => {
        const { count } = await admin
          .from("appointments")
          .select("id", { count: "exact", head: true })
          .eq("business_id", b.id);
        return count ?? 0;
      }),
    ),
  ]);

  return rows.map((b, i) => ({
    id: b.id,
    name: b.name,
    slug: b.slug,
    status: b.status,
    planName: b.plan_id ? (planName.get(b.plan_id) ?? null) : null,
    subscriptionStatus: b.subscription_status,
    trialEndsAt: b.trial_ends_at,
    createdAt: b.created_at,
    appointmentCount: counts[i]!,
    billing: states.get(b.id)!,
  }));
}

export async function getPlatformMetrics() {
  const admin = createAdminClient();
  const countWhere = async (status?: BusinessStatus) => {
    let q = admin
      .from("businesses")
      .select("id", { count: "exact", head: true });
    if (status) q = q.eq("status", status);
    const { count } = await q;
    return count ?? 0;
  };
  const { count: appointments } = await admin
    .from("appointments")
    .select("id", { count: "exact", head: true });

  const [total, active, trial, suspended] = await Promise.all([
    countWhere(),
    countWhere("active"),
    countWhere("trial"),
    countWhere("suspended"),
  ]);

  const collected = await collectedThisMonth();

  return {
    total,
    active,
    trial,
    suspended,
    appointments: appointments ?? 0,
    collectedThisMonth: collected,
  };
}

export async function listPlans() {
  const admin = createAdminClient();
  const { data } = await admin
    .from("subscription_plans")
    .select("id, name, stripe_price_id, monthly_booking_limit, price, features")
    .order("price");
  return data ?? [];
}

export type PlanRow = Awaited<ReturnType<typeof listPlans>>[number];

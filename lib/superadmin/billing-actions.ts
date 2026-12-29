"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { isSuperadmin } from "@/lib/superadmin/auth";
import { emptyToUndefined, type FormState } from "@/lib/forms";

type Result = { ok: boolean; error?: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const date = z.string().regex(DATE_RE, { message: "Fecha inválida." });

function revalidate(businessId: string) {
  revalidatePath("/superadmin");
  revalidatePath(`/superadmin/negocios/${businessId}`);
}

/** Cambia el plan de un negocio (Stripe en pausa: lo decide Carlos). */
export async function setBusinessPlan(
  businessId: string,
  planId: string,
): Promise<Result> {
  if (!(await isSuperadmin())) return { ok: false, error: "No autorizado." };

  const admin = createAdminClient();
  const { data: plan } = await admin
    .from("subscription_plans")
    .select("id")
    .eq("id", planId)
    .maybeSingle();
  if (!plan) return { ok: false, error: "Plan no encontrado." };

  const { error } = await admin
    .from("businesses")
    .update({ plan_id: planId })
    .eq("id", businessId);
  if (error) return { ok: false, error: "No se pudo cambiar el plan." };

  revalidate(businessId);
  return { ok: true };
}

const startSchema = z.object({
  business_id: z.uuid(),
  billing_start_date: z.preprocess(emptyToUndefined, date.optional()),
});

/** Fecha de inicio de la suscripción manual (vacía = sin configurar). */
export async function setBillingStartDate(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!(await isSuperadmin())) return { error: "No autorizado." };

  const parsed = startSchema.safeParse({
    business_id: formData.get("business_id"),
    billing_start_date: formData.get("billing_start_date"),
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const d = parsed.data;

  const admin = createAdminClient();
  const { error } = await admin
    .from("businesses")
    .update({ billing_start_date: d.billing_start_date ?? null })
    .eq("id", d.business_id);
  if (error) return { error: "No se pudo guardar la fecha." };

  revalidate(d.business_id);
  return { message: "Fecha guardada." };
}

const paymentSchema = z
  .object({
    business_id: z.uuid(),
    period_start: date,
    period_end: date,
    amount: z.coerce
      .number({ message: "Monto inválido." })
      .min(0, { message: "El monto no puede ser negativo." }),
    paid_on: date,
    note: z.preprocess(emptyToUndefined, z.string().trim().max(200).optional()),
  })
  .refine((d) => d.period_end > d.period_start, {
    path: ["period_end"],
    message: "El periodo debe terminar después de empezar.",
  });

/**
 * Registra un mes pagado. Si el negocio seguía en prueba, pasa a activo:
 * ya es un cliente que paga.
 */
export async function registerPayment(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!(await isSuperadmin())) return { error: "No autorizado." };

  const parsed = paymentSchema.safeParse({
    business_id: formData.get("business_id"),
    period_start: formData.get("period_start"),
    period_end: formData.get("period_end"),
    amount: formData.get("amount"),
    paid_on: formData.get("paid_on"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const d = parsed.data;

  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("status, billing_start_date")
    .eq("id", d.business_id)
    .maybeSingle();
  if (!business) return { error: "Negocio no encontrado." };
  if (!business.billing_start_date) {
    return { error: "Primero elige la fecha de inicio." };
  }

  const { error } = await admin.from("subscription_payments").insert({
    business_id: d.business_id,
    period_start: d.period_start,
    period_end: d.period_end,
    amount: d.amount,
    paid_on: d.paid_on,
    note: d.note ?? null,
  });
  if (error) {
    if (error.code === "23505") return { error: "Ese mes ya está registrado." };
    return { error: "No se pudo registrar el pago." };
  }

  if (business.status === "trial") {
    await admin
      .from("businesses")
      .update({ status: "active" })
      .eq("id", d.business_id);
  }

  revalidate(d.business_id);
  return { message: "Pago registrado." };
}

/** Borra un pago registrado por error. */
export async function deletePayment(paymentId: string): Promise<Result> {
  if (!(await isSuperadmin())) return { ok: false, error: "No autorizado." };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("subscription_payments")
    .delete()
    .eq("id", paymentId)
    .select("business_id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "No se pudo borrar el pago." };

  revalidate(data.business_id);
  return { ok: true };
}

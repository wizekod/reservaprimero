"use client";

import { useActionState } from "react";

import { setBillingStartDate } from "@/lib/superadmin/billing-actions";
import type { FormState } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFormToast } from "./use-form-toast";

export function StartDateForm({
  businessId,
  startDate,
}: {
  businessId: string;
  startDate: string | null;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    setBillingStartDate,
    {},
  );
  useFormToast(state);
  const err = state.fieldErrors?.billing_start_date?.[0];

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="business_id" value={businessId} />
      <div className="flex gap-2">
        <Input
          type="date"
          name="billing_start_date"
          aria-label="Fecha de inicio"
          defaultValue={startDate ?? ""}
          aria-invalid={err ? true : undefined}
        />
        <Button type="submit" variant="outline" disabled={pending}>
          Guardar
        </Button>
      </div>
      {err ? <p className="text-sm text-destructive">{err}</p> : null}
      <p className="text-xs text-muted-foreground">
        Cada mes de suscripción empieza este día. Déjala vacía para quitar el
        cobro manual.
      </p>
    </form>
  );
}

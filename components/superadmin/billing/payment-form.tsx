"use client";

import { useActionState } from "react";

import { registerPayment } from "@/lib/superadmin/billing-actions";
import type { FormState } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormToast } from "./use-form-toast";

/**
 * `key` desde la página con el periodo propuesto: al registrar un pago el
 * periodo siguiente cambia y el formulario se monta de nuevo con él.
 */
export function PaymentForm({
  businessId,
  period,
  amount,
  today,
}: {
  businessId: string;
  period: { start: string; end: string };
  amount: number;
  today: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    registerPayment,
    {},
  );
  useFormToast(state);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  const field = (name: string, label: string, input: React.ReactNode) => (
    <div className="space-y-1.5">
      <Label htmlFor={`pay-${name}`}>{label}</Label>
      {input}
      {err(name) ? (
        <p className="text-sm text-destructive">{err(name)}</p>
      ) : null}
    </div>
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="business_id" value={businessId} />
      <div className="grid gap-3 sm:grid-cols-2">
        {field(
          "period_start",
          "Mes desde",
          <Input
            id="pay-period_start"
            type="date"
            name="period_start"
            defaultValue={period.start}
            required
          />,
        )}
        {field(
          "period_end",
          "Hasta",
          <Input
            id="pay-period_end"
            type="date"
            name="period_end"
            defaultValue={period.end}
            required
          />,
        )}
        {field(
          "amount",
          "Monto (MXN)",
          <Input
            id="pay-amount"
            type="number"
            name="amount"
            min={0}
            step="0.01"
            defaultValue={amount}
            required
          />,
        )}
        {field(
          "paid_on",
          "Te pagó el",
          <Input
            id="pay-paid_on"
            type="date"
            name="paid_on"
            defaultValue={today}
            required
          />,
        )}
      </div>
      {field(
        "note",
        "Nota (opcional)",
        <Input
          id="pay-note"
          name="note"
          maxLength={200}
          placeholder="Transferencia, efectivo…"
        />,
      )}
      <Button type="submit" disabled={pending}>
        Registrar pago
      </Button>
    </form>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { deletePayment } from "@/lib/superadmin/billing-actions";
import { formatDate, formatMoney } from "@/lib/billing/format";
import type { PaymentRow } from "@/lib/superadmin/billing";
import { Button } from "@/components/ui/button";

function DeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);

  function run() {
    if (!confirm) {
      setConfirm(true);
      setTimeout(() => setConfirm(false), 4000);
      return;
    }
    startTransition(async () => {
      const res = await deletePayment(id);
      if (res.ok) router.refresh();
      else toast.error(res.error ?? "Error");
      setConfirm(false);
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-destructive"
      disabled={pending}
      onClick={run}
    >
      {confirm ? "¿Borrar?" : "Borrar"}
    </Button>
  );
}

export function PaymentHistory({ payments }: { payments: PaymentRow[] }) {
  if (payments.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aún no hay pagos registrados.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-medium">Periodo</th>
            <th className="py-2 pr-3 font-medium">Monto</th>
            <th className="py-2 pr-3 font-medium">Pagado el</th>
            <th className="py-2 pr-3 font-medium">Nota</th>
            <th />
          </tr>
        </thead>
        <tbody className="divide-y">
          {payments.map((p) => (
            <tr key={p.id}>
              <td className="whitespace-nowrap py-2 pr-3">
                {formatDate(p.period_start)} → {formatDate(p.period_end)}
              </td>
              <td className="py-2 pr-3 tabular-nums">
                {formatMoney(p.amount)}
              </td>
              <td className="whitespace-nowrap py-2 pr-3">
                {formatDate(p.paid_on)}
              </td>
              <td className="py-2 pr-3 text-muted-foreground">
                {p.note ?? "—"}
              </td>
              <td className="py-2 text-right">
                <DeleteButton id={p.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

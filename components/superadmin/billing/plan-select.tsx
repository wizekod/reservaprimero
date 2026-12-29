"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { setBusinessPlan } from "@/lib/superadmin/billing-actions";
import { formatMoney } from "@/lib/billing/format";

export function PlanSelect({
  businessId,
  planId,
  plans,
}: {
  businessId: string;
  planId: string | null;
  plans: { id: string; name: string; price: number }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    startTransition(async () => {
      const res = await setBusinessPlan(businessId, next);
      if (res.ok) {
        toast.success("Plan cambiado.");
        router.refresh();
      } else toast.error(res.error ?? "Error");
    });
  }

  return (
    <select
      aria-label="Plan"
      className="h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
      defaultValue={planId ?? ""}
      disabled={pending}
      onChange={(e) => change(e.target.value)}
    >
      {planId === null ? <option value="">Sin plan</option> : null}
      {plans.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name} · {formatMoney(p.price)} al mes
        </option>
      ))}
    </select>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getBusinessBilling } from "@/lib/superadmin/billing";
import { todayInMexico } from "@/lib/billing/manual";
import { formatDate } from "@/lib/billing/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BillingBadge } from "@/components/superadmin/billing/billing-badge";
import { PlanSelect } from "@/components/superadmin/billing/plan-select";
import { StartDateForm } from "@/components/superadmin/billing/start-date-form";
import { PaymentForm } from "@/components/superadmin/billing/payment-form";
import { PaymentHistory } from "@/components/superadmin/billing/payment-history";

export const metadata: Metadata = { title: "Negocio · ReservaPrimero" };

const STATUS_LABEL = {
  active: "Activo",
  trial: "Prueba",
  suspended: "Suspendido",
} as const;

export default async function NegocioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await getBusinessBilling(id);
  if (!data) notFound();
  const { business, plans, payments, state } = data;
  const plan = plans.find((p) => p.id === business.plan_id);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link
        href="/superadmin"
        className="text-sm text-muted-foreground underline underline-offset-4"
      >
        ← Plataforma
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {business.name}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <a
            href={`/${business.slug}`}
            className="underline underline-offset-2"
          >
            /{business.slug}
          </a>
          <span>· {STATUS_LABEL[business.status]}</span>
          <BillingBadge state={state} />
        </div>
        {state.dueDate ? (
          <p className="text-sm">
            {state.paidUntil
              ? `Pagado hasta el ${formatDate(state.paidUntil, "long")}. `
              : "Sin pagos registrados. "}
            Siguiente cobro:{" "}
            <strong>{formatDate(state.dueDate, "long")}</strong>.
          </p>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Plan</CardTitle>
        </CardHeader>
        <CardContent>
          <PlanSelect
            businessId={business.id}
            planId={business.plan_id}
            plans={plans}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fecha de inicio</CardTitle>
        </CardHeader>
        <CardContent>
          <StartDateForm
            businessId={business.id}
            startDate={business.billing_start_date}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Registrar pago</CardTitle>
        </CardHeader>
        <CardContent>
          {state.nextPeriod ? (
            <PaymentForm
              key={`${state.nextPeriod.start}-${business.plan_id}`}
              businessId={business.id}
              period={state.nextPeriod}
              amount={plan?.price ?? 0}
              today={todayInMexico()}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Primero elige la fecha de inicio.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historial de pagos</CardTitle>
        </CardHeader>
        <CardContent>
          <PaymentHistory payments={payments} />
        </CardContent>
      </Card>
    </div>
  );
}

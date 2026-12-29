import { formatDate } from "@/lib/billing/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ManualSubscriptionPanel({
  planName,
  monthlyLimit,
  paidUntil,
}: {
  planName: string;
  monthlyLimit: number | null;
  paidUntil: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan {planName}</CardTitle>
        <CardDescription>
          {monthlyLimit == null
            ? "Reservas ilimitadas."
            : `Hasta ${monthlyLimit} reservas al mes.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        {paidUntil ? (
          <p>Pagado hasta el {formatDate(paidUntil, "long")}.</p>
        ) : null}
        <p>Para cambiar de plan o hacer tu pago, contacta a ReservaPrimero.</p>
      </CardContent>
    </Card>
  );
}

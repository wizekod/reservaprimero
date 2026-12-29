import type { BillingState } from "@/lib/billing/manual";

const STYLE = {
  unset: "bg-muted text-muted-foreground",
  current: "bg-emerald-500/15 text-emerald-700",
  due_soon: "bg-amber-500/15 text-amber-700",
  overdue: "bg-destructive/15 text-destructive",
} as const;

function label(state: BillingState): string {
  switch (state.kind) {
    case "unset":
      return "Sin configurar";
    case "current":
      return "Al corriente";
    case "due_soon":
      return state.daysLeft === 1
        ? "Vence mañana"
        : `Vence en ${state.daysLeft} días`;
    case "overdue":
      return "Vencido";
  }
}

export function BillingBadge({ state }: { state: BillingState }) {
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${STYLE[state.kind]}`}
    >
      {label(state)}
    </span>
  );
}

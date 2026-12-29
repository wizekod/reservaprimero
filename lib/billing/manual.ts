/**
 * Cobro manual de suscripciones (Stripe en pausa).
 *
 * Cada negocio tiene una fecha de inicio y paga por meses de aniversario:
 * si empezó el 15, cada periodo va del 15 al 15; si empezó el 31, en febrero
 * cae el 28/29 y en marzo vuelve al 31. `period_end` es exclusivo: el
 * periodo 15-ene → 15-feb está pagado hasta el 15-feb, que es también la
 * fecha del siguiente cobro.
 *
 * Todas las fechas son texto `YYYY-MM-DD` para que no se corran por zona
 * horaria. Funciones puras: el "hoy" lo pasa quien llama.
 */

export type ManualPayment = { period_start: string; period_end: string };

export type BillingKind = "unset" | "current" | "due_soon" | "overdue";

export type BillingState = {
  kind: BillingKind;
  /** Fin del periodo pagado más reciente (exclusivo); null sin pagos. */
  paidUntil: string | null;
  /** Fecha del siguiente cobro. */
  dueDate: string | null;
  /** Días de hoy a `dueDate`; 0 o menos = vencido. */
  daysLeft: number | null;
  /** Periodo que cubriría el siguiente pago. */
  nextPeriod: { start: string; end: string } | null;
};

/** "Por vencer" cuando faltan este número de días o menos. */
export const DUE_SOON_DAYS = 5;

const DAY_MS = 86_400_000;

function parse(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return [y, m - 1, d];
}

function format(y: number, m: number, d: number): string {
  const t = new Date(Date.UTC(y, m, d));
  return t.toISOString().slice(0, 10);
}

/** `start` + `months` meses, con el día de `start` recortado al fin de mes. */
export function addMonthsAnchored(start: string, months: number): string {
  const [y, m, d] = parse(start);
  const lastDay = new Date(Date.UTC(y, m + months + 1, 0)).getUTCDate();
  return format(y, m + months, Math.min(d, lastDay));
}

/** Primer aniversario mensual de `start` estrictamente posterior a `after`. */
export function nextAnniversary(start: string, after: string): string {
  const [sy, sm] = parse(start);
  const [ay, am] = parse(after);
  // Empieza cerca del mes de `after` en vez de recorrer desde el inicio.
  // k = 0 es la propia fecha de inicio, por si es posterior a `after`.
  let k = Math.max(0, (ay - sy) * 12 + (am - sm));
  while (addMonthsAnchored(start, k) <= after) k++;
  while (k > 0 && addMonthsAnchored(start, k - 1) > after) k--;
  return addMonthsAnchored(start, k);
}

function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = parse(from);
  const [ty, tm, td] = parse(to);
  return Math.round((Date.UTC(ty, tm, td) - Date.UTC(fy, fm, fd)) / DAY_MS);
}

export function billingState(input: {
  startDate: string | null;
  payments: ManualPayment[];
  today: string;
}): BillingState {
  const { startDate, payments, today } = input;
  if (!startDate) {
    return {
      kind: "unset",
      paidUntil: null,
      dueDate: null,
      daysLeft: null,
      nextPeriod: null,
    };
  }

  const paidUntil = payments.reduce<string | null>(
    (max, p) => (max === null || p.period_end > max ? p.period_end : max),
    null,
  );
  const dueDate = paidUntil ?? startDate;
  const daysLeft = daysBetween(today, dueDate);
  const kind: BillingKind =
    daysLeft <= 0
      ? "overdue"
      : daysLeft <= DUE_SOON_DAYS
        ? "due_soon"
        : "current";

  return {
    kind,
    paidUntil,
    dueDate,
    daysLeft,
    nextPeriod: { start: dueDate, end: nextAnniversary(startDate, dueDate) },
  };
}

/** Fecha de hoy en Ciudad de México, como `YYYY-MM-DD`. */
export function todayInMexico(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

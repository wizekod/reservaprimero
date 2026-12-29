/** Fecha `YYYY-MM-DD` en español, sin correrse por zona horaria. */
export function formatDate(
  date: string,
  style: "short" | "long" = "short",
): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("es", {
    day: "numeric",
    month: style,
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Monto en pesos mexicanos. */
export function formatMoney(amount: number): string {
  return amount.toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 2,
  });
}

/**
 * Cómo se cobra la suscripción a los negocios.
 *  - "manual": Carlos cobra por fuera y lo registra en /superadmin (actual).
 *  - "stripe": Checkout + Billing Portal (código conservado, en pausa).
 */
export const BILLING_MODE: "manual" | "stripe" = "manual";

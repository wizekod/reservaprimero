/**
 * Cobro manual de suscripciones: periodos por aniversario, estado de cobro
 * y la tabla de pagos (RLS, únicos, cascada).
 *
 * Uso:  node --env-file=.env.local qa/cobro-manual.mjs
 */
import { createJiti } from "../node_modules/jiti/lib/jiti.mjs";

import { ok, section, summary } from "./lib.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const jiti = createJiti(import.meta.url, { alias: { "@": ROOT } });

const { addMonthsAnchored, nextAnniversary, billingState, todayInMexico } =
  await jiti.import("../lib/billing/manual.ts");

section("periodos");
ok(addMonthsAnchored("2027-01-31", 1) === "2027-02-28", "31-ene + 1 = 28-feb");
ok(addMonthsAnchored("2027-01-31", 2) === "2027-03-31", "vuelve al 31 en marzo");
ok(addMonthsAnchored("2028-01-31", 1) === "2028-02-29", "bisiesto");
ok(addMonthsAnchored("2027-11-15", 2) === "2028-01-15", "cruza de año");
ok(nextAnniversary("2027-01-15", "2027-01-15") === "2027-02-15", "estrictamente después");
ok(nextAnniversary("2027-01-31", "2027-02-28") === "2027-03-31", "aniversario recortado");

section("estado");
const st = (startDate, payments, today) => billingState({ startDate, payments, today });
ok(st(null, [], "2027-01-10").kind === "unset", "sin fecha = sin configurar");
let s = st("2027-01-15", [], "2027-01-15");
ok(s.kind === "overdue" && s.dueDate === "2027-01-15" && s.paidUntil === null,
  "sin pagos vence en la fecha de inicio");
ok(s.nextPeriod.start === "2027-01-15" && s.nextPeriod.end === "2027-02-15", "propone el primer mes");
ok(st("2027-03-01", [], "2027-01-10").kind === "current", "inicio futuro lejano: al corriente");
ok(st("2027-01-14", [], "2027-01-10").kind === "due_soon", "faltan 4 días: por vencer");
const p1 = { period_start: "2027-01-15", period_end: "2027-02-15" };
const p2 = { period_start: "2027-02-15", period_end: "2027-03-15" };
s = st("2027-01-15", [p2, p1], "2027-02-20");
ok(s.kind === "current" && s.paidUntil === "2027-03-15" && s.daysLeft === 23,
  "pagado hasta el mayor period_end");
ok(s.nextPeriod.start === "2027-03-15" && s.nextPeriod.end === "2027-04-15", "siguiente mes sin pagar");
ok(st("2027-01-15", [p1], "2027-02-20").kind === "overdue", "al quitar el último pago vuelve a vencido");
s = st("2027-01-20", [p1], "2027-02-01");
ok(s.paidUntil === "2027-02-15" && s.nextPeriod.start === "2027-02-15" && s.nextPeriod.end === "2027-02-20",
  "fecha de inicio cambiada: el periodo cierra en el aniversario nuevo");
ok(nextAnniversary("2027-03-01", "2027-01-15") === "2027-03-01",
  "inicio movido después de lo pagado: cierra en la fecha de inicio");
ok(/^\d{4}-\d{2}-\d{2}$/.test(todayInMexico()), "hoy como YYYY-MM-DD");
ok(todayInMexico(new Date("2027-01-01T05:00:00Z")) === "2026-12-31", "hoy en Ciudad de México, no UTC");

summary();

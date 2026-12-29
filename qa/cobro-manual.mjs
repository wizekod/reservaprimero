/**
 * Cobro manual de suscripciones: periodos por aniversario, estado de cobro
 * y la tabla de pagos (RLS, únicos, cascada).
 *
 * Uso:  node --env-file=.env.local qa/cobro-manual.mjs
 */
import { createJiti } from "../node_modules/jiti/lib/jiti.mjs";

import {
  RUN, asUser, createUser, deleteBusiness, deleteUser, insert, ok, rest, section, summary,
} from "./lib.mjs";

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

section("lectura por páginas");
const { fetchAllPages } = await jiti.import("../lib/supabase/paginate.ts");
const all = Array.from({ length: 2345 }, (_, i) => i);
const calls = [];
const got = await fetchAllPages(async (from, to) => {
  calls.push([from, to]);
  return { data: all.slice(from, to + 1), error: null };
}, 1000);
ok(got.length === 2345 && got.at(-1) === 2344, "junta todas las páginas, no sólo las primeras 1000");
ok(calls.length === 3 && calls[1][0] === 1000 && calls[1][1] === 1999, "pide rangos consecutivos");
let threw = false;
try {
  await fetchAllPages(async () => ({ data: null, error: { message: "x" } }), 1000);
} catch { threw = true; }
ok(threw, "un error de la consulta no se toma como lista vacía");

section("base de datos");
const SLUG = `qa-cobro-${RUN}`;
const biz = await insert("businesses", {
  name: "QA Cobro", slug: SLUG, status: "trial", timezone: "America/Mexico_City",
  billing_start_date: "2027-01-15",
});
const owner = await createUser(`qa-cobro-${RUN}@example.com`);
try {
  await rest(`profiles?id=eq.${owner.uid}`, {
    method: "PATCH", body: JSON.stringify({ business_id: biz.id }),
  });
  const pay = (extra = {}) =>
    rest("subscription_payments", {
      method: "POST",
      body: JSON.stringify({
        business_id: biz.id, period_start: "2027-01-15", period_end: "2027-02-15",
        amount: 499, paid_on: "2027-01-14", note: "transferencia", ...extra,
      }),
    });
  ok((await pay()).status === 201, "registra un pago");
  ok((await pay()).status === 409, "el mismo mes dos veces se rechaza");
  ok((await pay({ period_start: "2027-03-15", period_end: "2027-03-15" })).status === 400,
    "el periodo debe terminar después de empezar");
  ok((await pay({ period_start: "2027-04-15", period_end: "2027-05-15", amount: -1 })).status === 400,
    "monto negativo se rechaza");

  const asOwner = asUser(owner.token);
  const read = await asOwner(`subscription_payments?business_id=eq.${biz.id}`);
  const rows = read.ok ? await read.json() : [];
  ok(rows.length === 0, "el dueño del negocio no puede leer los pagos");
  const write = await asOwner("subscription_payments", {
    method: "POST",
    body: JSON.stringify({
      business_id: biz.id, period_start: "2027-06-15", period_end: "2027-07-15",
      amount: 0, paid_on: "2027-06-15",
    }),
  });
  ok(write.status === 401 || write.status === 403, "ni registrarlos");
  const move = await asOwner(`businesses?id=eq.${biz.id}`, {
    method: "PATCH", body: JSON.stringify({ billing_start_date: "2030-01-01" }),
  });
  const [after] = await (await rest(`businesses?id=eq.${biz.id}&select=billing_start_date`)).json();
  ok(!move.ok && after.billing_start_date === "2027-01-15", "ni mover su fecha de inicio");

  await deleteBusiness(SLUG);
  const left = await (await rest(`subscription_payments?business_id=eq.${biz.id}`)).json();
  ok(Array.isArray(left) && left.length === 0, "al borrar el negocio se van sus pagos");
} finally {
  await deleteBusiness(SLUG);
  await deleteUser(owner.uid);
}

summary();

/**
 * WhatsApp vía Twilio: qué se le manda a Twilio y cómo se comprueba la firma
 * de sus avisos de estado. Sin red: `fetch` está simulado, no se envía nada.
 */
import { createHmac } from "node:crypto";

import { createJiti } from "../node_modules/jiti/lib/jiti.mjs";

import { ok, section, summary } from "./lib.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const jiti = createJiti(import.meta.url, { alias: { "@": ROOT } });

// Credenciales de mentira, sólo dentro de este proceso.
for (const k of Object.keys(process.env)) {
  if (k.startsWith("TWILIO_") || k.startsWith("WHATSAPP_")) delete process.env[k];
}
process.env.NEXT_PUBLIC_APP_URL = "https://reservaprimero.com";

const { sendWhatsApp, whatsAppProvider } = await jiti.import(
  "../lib/notifications/whatsapp.ts",
);
const { POST } = await jiti.import("../app/api/webhooks/twilio/route.ts");

const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init });
  return new Response(JSON.stringify({ sid: "SM123" }), { status: 201 });
};
const PARAMS = ["María", "Piedi", "Pedicure", "jueves 10:00", "Ana", "https://x/r/t"];

section("sin credenciales");
ok(whatsAppProvider() === null, "no hay proveedor");
ok((await sendWhatsApp({ to: "523312345678", template: "cita_confirmada", params: PARAMS })).status === "skipped",
  "se omite sin llamar a nadie");
ok(calls.length === 0, "ni una petición");

section("Twilio");
process.env.TWILIO_ACCOUNT_SID = "AC_test";
process.env.TWILIO_AUTH_TOKEN = "token_test";
process.env.WHATSAPP_ACCESS_TOKEN = "meta";
process.env.WHATSAPP_PHONE_NUMBER_ID = "1";
ok(whatsAppProvider() === "twilio", "con las dos credenciales gana Twilio");

let r = await sendWhatsApp({ to: "523312345678", template: "cita_confirmada", params: PARAMS });
ok(r.status === "failed" && /TWILIO_WHATSAPP_FROM/.test(r.error), "sin remitente falla con un mensaje claro");

process.env.TWILIO_WHATSAPP_FROM = "+5233000000";
r = await sendWhatsApp({ to: "523312345678", template: "cita_confirmada", params: PARAMS });
ok(r.status === "failed" && /cita_confirmada/.test(r.error), "sin Content SID dice cuál falta");

process.env.TWILIO_CONTENT_SIDS = JSON.stringify({ cita_confirmada: "HXabc" });
r = await sendWhatsApp({
  to: "523312345678",
  template: "cita_confirmada",
  params: ["María\nJosé", ...PARAMS.slice(1)],
});
ok(r.status === "sent" && r.id === "SM123", "envía y guarda el SID del mensaje");
const c = calls.at(-1);
const body = new URLSearchParams(c.init.body.toString());
ok(c.url === "https://api.twilio.com/2010-04-01/Accounts/AC_test/Messages.json", "a la API de mensajes de la cuenta");
ok(c.init.headers.Authorization === `Basic ${Buffer.from("AC_test:token_test").toString("base64")}`, "con autenticación básica");
ok(body.get("To") === "whatsapp:+523312345678", "destinatario con prefijo whatsapp:+");
ok(body.get("From") === "whatsapp:+5233000000", "remitente con prefijo whatsapp:");
ok(body.get("ContentSid") === "HXabc", "plantilla por Content SID");
const vars = JSON.parse(body.get("ContentVariables"));
ok(vars["1"] === "María José" && vars["6"] === "https://x/r/t" && Object.keys(vars).length === 6,
  "variables 1…6, sin saltos de línea");
ok(body.get("StatusCallback") === "https://reservaprimero.com/api/webhooks/twilio", "pide aviso de estado");

process.env.TWILIO_WHATSAPP_FROM = "MG999";
await sendWhatsApp({ to: "523312345678", template: "cita_confirmada", params: PARAMS });
const b2 = new URLSearchParams(calls.at(-1).init.body.toString());
ok(b2.get("MessagingServiceSid") === "MG999" && !b2.get("From"), "con MG… usa el Messaging Service");

globalThis.fetch = async () => new Response('{"code":63016,"message":"x"}', { status: 400 });
r = await sendWhatsApp({ to: "523312345678", template: "cita_confirmada", params: PARAMS });
ok(r.status === "failed" && /Twilio 400/.test(r.error), "un rechazo de Twilio queda como fallido con su error");
globalThis.fetch = realFetch;

section("aviso de estado (firma)");
const form = { MessageSid: "SM123", MessageStatus: "undelivered", ErrorCode: "63016" };
const sign = (token) =>
  createHmac("sha1", token)
    .update("https://reservaprimero.com/api/webhooks/twilio" +
      Object.keys(form).sort().map((k) => k + form[k]).join(""))
    .digest("base64");
const req = (sig) =>
  new Request("http://interno/api/webhooks/twilio", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sig },
    body: new URLSearchParams(form),
  });
const quiet = console.error;
console.error = () => {};
ok((await POST(req(sign("token_test")))).status === 204, "con la firma correcta se acepta");
ok((await POST(req(sign("otro")))).status === 403, "con otra firma se rechaza");
ok((await POST(req(""))).status === 403, "sin firma se rechaza");
console.error = quiet;

summary();

import type { SendResult } from "@/lib/notifications/email";

/**
 * Plantillas de WhatsApp (categoría "Utility"). El valor es el número de
 * variables del cuerpo ({{1}}…{{n}}), en el orden en que se pasan. El texto a
 * registrar está en DEPLOY.md.
 *
 * Con Meta directo se envían por nombre; con Twilio, por el Content SID
 * (HX…) de cada una, que va en TWILIO_CONTENT_SIDS.
 */
export const WHATSAPP_TEMPLATES = {
  cita_confirmada: 6, // nombre, negocio, servicio, fecha, profesional, enlace
  cita_reagendada: 6, // idem
  cita_recordatorio: 6, // idem
  cita_cancelada: 4, // nombre, negocio, fecha, enlace para volver a reservar
} as const;

export type WhatsAppTemplate = keyof typeof WHATSAPP_TEMPLATES;

// Cada versión de la Graph API vive unos dos años; subirla al caducar.
const GRAPH_VERSION = "v23.0";

/**
 * Destinatario: sólo dígitos, con código de país (lo que pide la Cloud API;
 * Twilio lo recibe con "+" delante). Recibe `customers.phone_key` (E.164); devuelve null si no hay.
 */
export function toWhatsAppAddress(phoneKey: string | null | undefined): string | null {
  if (!phoneKey) return null;
  const digits = phoneKey.replace(/\D/g, "");
  return digits.length >= 8 ? digits : null;
}

/** Proveedor activo: Twilio si tiene credenciales, si no Meta directo. */
export function whatsAppProvider(): "twilio" | "meta" | null {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) return "twilio";
  if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) return "meta";
  return null;
}

// Meta rechaza variables vacías o con saltos de línea (también vía Twilio).
const cleanParam = (p: string) => p.replace(/\s+/g, " ").trim() || "-";

/**
 * Envío por WhatsApp (HTTP, sin SDK). Modo protegido: si no hay credenciales
 * de ningún proveedor se omite. Los mensajes que inicia el negocio sólo
 * pueden ser plantillas aprobadas, así que no hay texto libre.
 */
export async function sendWhatsApp(args: {
  to: string; // salida de toWhatsAppAddress
  template: WhatsAppTemplate;
  params: string[];
}): Promise<SendResult> {
  const provider = whatsAppProvider();
  if (!provider) {
    return { status: "skipped", reason: "credenciales de WhatsApp no configuradas" };
  }
  if (args.params.length !== WHATSAPP_TEMPLATES[args.template]) {
    return {
      status: "failed",
      error: `plantilla ${args.template}: se esperaban ${WHATSAPP_TEMPLATES[args.template]} variables`,
    };
  }
  const params = args.params.map(cleanParam);
  try {
    return provider === "twilio"
      ? await sendViaTwilio(args.to, args.template, params)
      : await sendViaMeta(args.to, args.template, params);
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message : "error" };
  }
}

/**
 * Content SIDs de Twilio por plantilla, en una sola variable JSON:
 * {"cita_confirmada":"HX…","cita_reagendada":"HX…",…}.
 */
function twilioContentSid(template: WhatsAppTemplate): string | null {
  try {
    const map = JSON.parse(process.env.TWILIO_CONTENT_SIDS ?? "{}") as Record<string, string>;
    return map[template] ?? null;
  } catch {
    return null;
  }
}

async function sendViaTwilio(
  to: string,
  template: WhatsAppTemplate,
  params: string[],
): Promise<SendResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  // Número remitente (+52…) o Messaging Service (MG…).
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!from) return { status: "failed", error: "falta TWILIO_WHATSAPP_FROM" };
  const contentSid = twilioContentSid(template);
  if (!contentSid) {
    return { status: "failed", error: `falta el Content SID de ${template} en TWILIO_CONTENT_SIDS` };
  }

  const form = new URLSearchParams({
    To: `whatsapp:+${to}`,
    ContentSid: contentSid,
    // Las variables de Twilio se llaman "1", "2"… como las de la plantilla.
    ContentVariables: JSON.stringify(
      Object.fromEntries(params.map((p, i) => [String(i + 1), p])),
    ),
    // Twilio acepta el envío y avisa después si WhatsApp no lo entregó.
    StatusCallback: twilioStatusCallbackUrl(),
  });
  if (from.startsWith("MG")) form.set("MessagingServiceSid", from);
  else form.set("From", `whatsapp:${from.startsWith("+") ? from : `+${from}`}`);

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    },
  );
  if (!res.ok) {
    return { status: "failed", error: `Twilio ${res.status}: ${await res.text()}` };
  }
  const data = (await res.json()) as { sid?: string };
  return { status: "sent", id: data.sid };
}

/** URL a la que Twilio avisa del estado de entrega (también firma con ella). */
export function twilioStatusCallbackUrl(): string {
  return `${(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "")}/api/webhooks/twilio`;
}

async function sendViaMeta(
  to: string,
  template: WhatsAppTemplate,
  params: string[],
): Promise<SendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN!;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const payload = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: template,
      language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "es" },
      components: [
        {
          type: "body",
          parameters: params.map((text) => ({ type: "text", text })),
        },
      ],
    },
  };

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    return { status: "failed", error: `WhatsApp ${res.status}: ${await res.text()}` };
  }
  const data = (await res.json()) as { messages?: { id?: string }[] };
  return { status: "sent", id: data.messages?.[0]?.id };
}

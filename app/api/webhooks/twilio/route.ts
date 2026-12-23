import { createHmac, timingSafeEqual } from "node:crypto";

import { twilioStatusCallbackUrl } from "@/lib/notifications/whatsapp";

export const dynamic = "force-dynamic";

/**
 * Avisos de estado de Twilio para cada WhatsApp enviado (`StatusCallback`).
 * Twilio acepta el envío al momento y avisa aquí si WhatsApp no lo entregó
 * (plantilla sin aprobar, número sin WhatsApp…). Por ahora sólo se
 * registran en los logs los fallos.
 */
export async function POST(request: Request) {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token) return new Response("twilio no configurado", { status: 200 });

  const params = new URLSearchParams(await request.text());

  // Firma de Twilio: HMAC-SHA1 de la URL + cada parámetro (clave y valor)
  // en orden alfabético. Se usa la URL configurada y no request.url, que
  // detrás del proxy de Vercel puede no coincidir con la que firmó Twilio.
  const data =
    twilioStatusCallbackUrl() +
    [...params.keys()]
      .sort()
      .map((k) => k + (params.get(k) ?? ""))
      .join("");
  const expected = createHmac("sha1", token).update(data).digest("base64");
  const a = Buffer.from(request.headers.get("x-twilio-signature") ?? "");
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return new Response("firma inválida", { status: 403 });
  }

  const status = params.get("MessageStatus");
  if (status === "failed" || status === "undelivered") {
    console.error(
      `[whatsapp/twilio] ${status} ${params.get("MessageSid") ?? ""}: error ${params.get("ErrorCode") ?? "?"}`,
    );
  }
  return new Response(null, { status: 204 });
}

import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  constantTimeEqual,
} from "../_shared/hardening.ts";
import { verifyHmacSha256Hex } from "../_shared/email-parser.ts";
import {
  analyzeTextPhishing,
  detectLanguageFromText,
  formatWhatsAppVerdictReply,
  type RiskLevel,
} from "../_shared/phishing-heuristics.ts";

interface WhatsAppMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  image?: { caption?: string };
  context?: { forwarded?: boolean; frequently_forwarded?: boolean };
}

interface WhatsAppWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: WhatsAppMessage[];
      };
    }>;
  }>;
}

async function sendWhatsAppReply(to: string, body: string): Promise<boolean> {
  const accessToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  if (!accessToken || !phoneNumberId || !to) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body, preview_url: false },
      }),
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

Deno.serve(async (req) => {
  const requestId = createRequestId();

  // Meta webhook verification handshake
  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token") ?? "";
    const challenge = url.searchParams.get("hub.challenge") ?? "";
    const expectedToken = Deno.env.get("WHATSAPP_VERIFY_TOKEN") ?? "";

    if (
      mode === "subscribe" &&
      expectedToken.length >= 8 &&
      constantTimeEqual(token, expectedToken) &&
      challenge
    ) {
      return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    return errorResponse("verification_failed", 403);
  }

  if (req.method !== "POST") {
    return errorResponse("method_not_allowed", 405);
  }

  try {
    const rawBody = await req.text();
    if (rawBody.length > 256_000) {
      return errorResponse("payload_too_large", 400);
    }

    const appSecret = Deno.env.get("WHATSAPP_APP_SECRET") ?? "";
    const signature = req.headers.get("x-hub-signature-256") ?? "";
    if (!appSecret || appSecret.length < 16 || !(await verifyHmacSha256Hex(appSecret, rawBody, signature))) {
      log("warn", "whatsapp-webhook unauthorized signature", { requestId });
      return errorResponse("unauthorized", 401);
    }

    const rate = checkClientRateLimit(req, "whatsapp-webhook", 60, 300, 60_000);
    if (!rate.allowed) {
      return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return errorResponse("invalid_input", 400);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return errorResponse("invalid_input", 400);
    }
    const payload = parsed as WhatsAppWebhookPayload;
    const messages = (payload.entry ?? [])
      .flatMap((e) => e.changes ?? [])
      .flatMap((c) => c.value?.messages ?? []);

    const replies: Array<{ to: string; risk: RiskLevel | "info"; text: string; sent: boolean }> = [];
    const IGNORED_TYPES = new Set(["reaction", "system", "unsupported", "order"]);

    for (const message of messages.slice(0, 10)) {
      if (message.type && IGNORED_TYPES.has(message.type)) continue;
      const sender = message.from ?? "";
      const textContent =
        message.type === "text"
          ? message.text?.body?.trim() ?? ""
          : message.type === "image"
            ? message.image?.caption?.trim() ?? ""
            : "";

      if (!textContent) {
        const guidance =
          "👋 *KlikNiet*\nStuur of forward een verdacht tekstbericht of link naar dit nummer om het meteen te laten scannen. Voor screenshots zonder tekst open je best de KlikNiet-app.";
        const sent = sender ? await sendWhatsAppReply(sender, guidance) : false;
        replies.push({ to: sender, risk: "info", text: guidance, sent });
        continue;
      }

      const locale = detectLanguageFromText(textContent);
      const result = analyzeTextPhishing(textContent, "message", null, locale);
      const replyText = formatWhatsAppVerdictReply(result, locale);
      const sent = sender ? await sendWhatsAppReply(sender, replyText) : false;
      replies.push({ to: sender, risk: result.risk, text: replyText, sent });
    }

    // Zero message retention: only anonymized counts/risks are logged.
    log("info", "whatsapp-webhook processed", {
      requestId,
      messageCount: replies.length,
      highRiskCount: replies.filter((r) => r.risk === "high_risk").length,
    });
    return jsonResponse({ ok: true, processed: replies.length, replies }, 200);
  } catch (e) {
    log("error", "whatsapp-webhook failed", { requestId, error: String(e) });
    return errorResponse("internal_error", 500);
  }
});

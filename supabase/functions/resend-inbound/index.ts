// Resend inbound webhook adapter.
//
// Resend sends metadata-only email.received events. This function verifies the
// Svix signature, retrieves the full received message from Resend, and forwards
// it to email-inbound using the existing HMAC-authenticated webhook contract.

const SVIX_TOLERANCE_SECONDS = 300;
const MAX_WEBHOOK_BODY_CHARS = 64_000;
const MAX_EMAIL_BODY_CHARS = 256_000;
const MAX_FALLBACK_TEXT_CHARS = 100_000;

interface ResendWebhookEvent {
  type?: unknown;
  data?: {
    email_id?: unknown;
    to?: unknown;
    from?: unknown;
  };
}

interface ResendReceivedEmail {
  to?: unknown;
  received_for?: unknown;
  from?: unknown;
  subject?: unknown;
  text?: unknown;
  headers?: unknown;
  authentication?: unknown;
  raw?: { download_url?: unknown } | null;
}

interface InboundPayload {
  to: string[];
  raw?: string;
  headers?: string;
  from?: string;
  subject?: string;
  text?: string;
}

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function log(level: "info" | "warn" | "error", message: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, message, ...fields }));
}

function createRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const decoded = atob(value);
    const bytes = new Uint8Array(decoded.length);
    for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifySvixSignature(
  secret: string,
  rawBody: string,
  headers: Headers,
  nowMs = Date.now(),
): Promise<boolean> {
  const id = headers.get("svix-id")?.trim() ?? "";
  const timestamp = headers.get("svix-timestamp")?.trim() ?? "";
  const signatureHeader = headers.get("svix-signature")?.trim() ?? "";
  if (!id || !timestamp || !signatureHeader) return false;
  if (!/^\d{1,12}$/.test(timestamp)) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) return false;
  if (Math.abs(Math.floor(nowMs / 1000) - timestampSeconds) > SVIX_TOLERANCE_SECONDS) return false;

  const encodedSecret = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  const keyBytes = base64ToBytes(encodedSecret);
  if (!keyBytes || keyBytes.length < 16) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signedContent = `${id}.${timestamp}.${rawBody}`;
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedContent));
  const expected = bytesToBase64(new Uint8Array(signature));

  const candidates = signatureHeader
    .split(/\s+/)
    .map((entry) => {
      const separator = entry.indexOf(",");
      if (separator < 1) return "";
      return entry.slice(0, separator) === "v1" ? entry.slice(separator + 1) : "";
    })
    .filter(Boolean);
  if (candidates.length === 0) return false;
  return candidates.some((candidate) => timingSafeEqual(candidate, expected));
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildFallbackHeaderBlock(email: ResendReceivedEmail): string {
  const lines: string[] = [];
  if (email.authentication && typeof email.authentication === "object" && !Array.isArray(email.authentication)) {
    const authentication = email.authentication as Record<string, unknown>;
    const results = ["spf", "dkim", "dmarc"].flatMap((name) => {
      const value = authentication[name];
      return typeof value === "string" && value.trim() ? [`${name}=${value.trim()}`] : [];
    });
    if (results.length > 0) lines.push(`Authentication-Results: resend-receive; ${results.join("; ")}`);
  }
  if (email.headers && typeof email.headers === "object" && !Array.isArray(email.headers)) {
    for (const [name, value] of Object.entries(email.headers as Record<string, unknown>)) {
      if (!/^[A-Za-z0-9-]+$/.test(name) || typeof value !== "string" || !value.trim()) continue;
      lines.push(`${name}: ${value.replace(/[\r\n]+/g, " ")}`);
    }
  }
  return lines.join("\n");
}

function extractSenderFromRawEmail(rawEmail: string): string {
  const match = rawEmail.match(/(?:^|\r?\n)From:\s*([^\r\n]+)/i);
  return match?.[1]?.trim() ?? "";
}

Deno.serve(async (req) => {
  const requestId = createRequestId();
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);

  const rawBody = await req.text();
  if (rawBody.length > MAX_WEBHOOK_BODY_CHARS) return jsonResponse({ error: "payload_too_large" }, 413);

  const webhookSecret = Deno.env.get("RESEND_WEBHOOK_SECRET");
  if (!webhookSecret) {
    log("error", "resend-inbound webhook secret missing", { requestId });
    return jsonResponse({ error: "server_not_configured" }, 500);
  }
  if (!(await verifySvixSignature(webhookSecret, rawBody, req.headers))) {
    log("warn", "resend-inbound unauthorized", { requestId });
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  let event: ResendWebhookEvent;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid event");
    event = parsed as ResendWebhookEvent;
  } catch {
    return jsonResponse({ error: "invalid_input" }, 400);
  }

  if (event.type !== "email.received") {
    log("info", "resend-inbound ignored event", {
      requestId,
      type: typeof event.type === "string" ? event.type : "unknown",
    });
    return jsonResponse({ ok: true, ignored: true }, 200);
  }

  const emailId = typeof event.data?.email_id === "string" ? event.data.email_id.trim() : "";
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(emailId)) {
    log("warn", "resend-inbound invalid email id", { requestId });
    return jsonResponse({ error: "invalid_input" }, 400);
  }

  const apiKey = Deno.env.get("RESEND_API_KEY") ?? Deno.env.get("EMAIL_REPLY_API_KEY");
  const inboundSecret = Deno.env.get("EMAIL_INBOUND_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!apiKey || !inboundSecret || inboundSecret.length < 16 || !supabaseUrl) {
    log("error", "resend-inbound not configured", {
      requestId,
      hasApiKey: Boolean(apiKey),
      hasInboundSecret: Boolean(inboundSecret && inboundSecret.length >= 16),
      hasSupabaseUrl: Boolean(supabaseUrl),
    });
    return jsonResponse({ error: "server_not_configured" }, 500);
  }

  try {
    const receivedRes = await fetch(
      `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!receivedRes.ok) {
      log("error", "resend-inbound retrieve failed", { requestId, status: receivedRes.status });
      return jsonResponse({ error: "upstream_failed" }, 502);
    }

    const received = (await receivedRes.json()) as ResendReceivedEmail;
    const apiRecipients = toStringArray(received.to);
    const eventRecipients = toStringArray(event.data?.to);
    const recipients = apiRecipients.length > 0
      ? apiRecipients
      : eventRecipients.length > 0
      ? eventRecipients
      : toStringArray(received.received_for);
    if (recipients.length === 0) {
      log("warn", "resend-inbound missing recipient", { requestId });
      return jsonResponse({ error: "invalid_input" }, 400);
    }

    let rawEmail = "";
    const downloadUrl = typeof received.raw?.download_url === "string" ? received.raw.download_url : "";
    if (downloadUrl) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(downloadUrl);
      } catch {
        return jsonResponse({ error: "upstream_failed" }, 502);
      }
      if (parsedUrl.protocol !== "https:") return jsonResponse({ error: "upstream_failed" }, 502);

      const rawRes = await fetch(downloadUrl, { signal: AbortSignal.timeout(8000) });
      if (!rawRes.ok) {
        log("error", "resend-inbound raw download failed", { requestId, status: rawRes.status });
        return jsonResponse({ error: "upstream_failed" }, 502);
      }
      rawEmail = await rawRes.text();
    }

    let inboundPayload: InboundPayload | null = null;
    const sender = (typeof received.from === "string" && received.from.trim())
      ? received.from.trim()
      : (typeof event.data?.from === "string" && event.data.from.trim())
      ? event.data.from.trim()
      : extractSenderFromRawEmail(rawEmail);
    if (rawEmail.trim() && rawEmail.length <= MAX_EMAIL_BODY_CHARS) {
      inboundPayload = { to: recipients, from: sender, raw: rawEmail };
    } else {
      // email-inbound rejects payloads over 256k chars. For larger messages or
      // missing raw content, fall back to Resend's parsed headers and text so
      // the text can still be scanned instead of silently dropping the email.
      const text = typeof received.text === "string" ? received.text : "";
      const headerBlock = buildFallbackHeaderBlock(received);
      if (text.trim() && headerBlock.trim()) {
        inboundPayload = {
          to: recipients,
          headers: headerBlock,
          from: sender,
          subject: typeof received.subject === "string" ? received.subject : "",
          text: text.slice(0, MAX_FALLBACK_TEXT_CHARS),
        };
        log("warn", "resend-inbound used parsed fallback", {
          requestId,
          rawLength: rawEmail.length,
          textLength: typeof text === "string" ? text.length : 0,
        });
      }
    }
    if (!inboundPayload) {
      log("error", "resend-inbound empty email payload", { requestId, rawLength: rawEmail.length });
      return jsonResponse({ error: "empty_email" }, 502);
    }

    const forwardBody = JSON.stringify(inboundPayload);
    const signature = await hmacSha256Hex(inboundSecret, forwardBody);
    const inboundRes = await fetch(
      `${supabaseUrl.replace(/\/$/, "")}/functions/v1/email-inbound`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-klikniet-signature": `sha256=${signature}`,
        },
        body: forwardBody,
        signal: AbortSignal.timeout(15000),
      },
    );

    if (inboundRes.status >= 400 && inboundRes.status < 500 && inboundRes.status !== 401 && inboundRes.status !== 429) {
      // Permanent input rejection: acknowledge the webhook so Resend does not
      // retry forever, but log the failure for follow-up.
      log("error", "email-inbound rejected forwarded payload", { requestId, status: inboundRes.status });
      return jsonResponse({ ok: false, error: "rejected" }, 200);
    }
    if (!inboundRes.ok) {
      log("error", "email-inbound invocation failed", { requestId, status: inboundRes.status });
      return jsonResponse({ error: "upstream_failed" }, 502);
    }

    let summary: Record<string, unknown> = { ok: true };
    try {
      const data = (await inboundRes.json()) as Record<string, unknown>;
      summary = {
        ok: true,
        risk: data.risk ?? null,
        stored: data.stored === true,
        replied: data.replied === true,
      };
    } catch {
      // The email was processed; an unreadable success body is not fatal.
    }
    log("info", "resend-inbound processed", {
      requestId,
      risk: summary.risk ?? null,
      stored: summary.stored ?? null,
      replied: summary.replied ?? null,
    });
    return jsonResponse(summary, 200);
  } catch (e) {
    log("error", "resend-inbound failed", {
      requestId,
      error: e instanceof Error ? e.message : String(e),
    });
    return jsonResponse({ error: "internal_error" }, 502);
  }
});

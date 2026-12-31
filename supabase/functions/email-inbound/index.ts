import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  constantTimeEqual,
  CORS_ALLOW_HEADERS,
} from "../_shared/hardening.ts";
import {
  extractInboxTokenFromAddress,
  parseEmailHeaders,
  sha256Hex,
  splitRawEmail,
  verifyHmacSha256Hex,
} from "../_shared/email-parser.ts";
import {
  analyzeTextPhishing,
  detectLanguageFromText,
  type BackendScanResult,
} from "../_shared/phishing-heuristics.ts";
import {
  hasConfiguredIpReputationProvider,
  lookupIpReputation,
  type IpReputationResult,
} from "../_shared/ip-reputation.ts";

interface InboundEmailPayload {
  to?: string | string[];
  from?: string;
  subject?: string;
  raw?: string;
  headers?: string;
  text?: string;
}

async function isAuthorizedWebhook(req: Request, rawBody: string): Promise<boolean> {
  const secret = Deno.env.get("EMAIL_INBOUND_WEBHOOK_SECRET");
  if (!secret || secret.length < 16) return false;

  const hmacHeader = req.headers.get("x-klikniet-signature") ?? "";
  if (hmacHeader) {
    return await verifyHmacSha256Hex(secret, rawBody, hmacHeader);
  }
  const directSecret = req.headers.get("x-webhook-secret") ?? "";
  if (directSecret && constantTimeEqual(directSecret, secret)) {
    return true;
  }
  return false;
}

async function storeForwardedScan(
  tokenHash: string,
  result: BackendScanResult,
): Promise<boolean> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return false;

  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/forwarded_scans`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        token_hash: tokenHash,
        channel: "email",
        risk: result.risk,
        result,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function sendEmailVerdictReply(toAddress: string, result: BackendScanResult): Promise<boolean> {
  const apiKey = Deno.env.get("EMAIL_REPLY_API_KEY");
  const fromAddress = Deno.env.get("EMAIL_REPLY_FROM") ?? "KlikNiet <check@klikniet.be>";
  if (!apiKey || !toAddress.includes("@")) return false;

  const reasonsText = result.reasons.slice(0, 4).map((r) => `- ${r.label}: ${r.detail}`).join("\n");
  const body = `${result.headline}\n\n${result.summary}\n\n${reasonsText}\n`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [toAddress],
        subject: `KlikNiet: ${result.headline}`,
        text: body,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  const requestId = createRequestId();

  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": CORS_ALLOW_HEADERS,
      },
    });
  }

  if (req.method !== "POST") {
    return errorResponse("method_not_allowed", 405);
  }

  const rate = checkClientRateLimit(req, "email-inbound", 30, 180, 60_000);
  if (!rate.allowed) {
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const rawBody = await req.text();
    if (rawBody.length > 256_000) {
      return errorResponse("payload_too_large", 400);
    }

    const authorized = await isAuthorizedWebhook(req, rawBody);
    if (!authorized) {
      log("warn", "email-inbound unauthorized", { requestId });
      return errorResponse("unauthorized", 401);
    }

    let rawHeaders = "";
    let emailBody = "";
    let recipient = "";
    let sender = "";

    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const payload = JSON.parse(rawBody) as InboundEmailPayload;
      recipient = Array.isArray(payload.to) ? payload.to.join(", ") : (payload.to ?? "");
      sender = payload.from ?? "";
      if (typeof payload.raw === "string" && payload.raw.trim()) {
        const split = splitRawEmail(payload.raw);
        rawHeaders = split.headers;
        emailBody = split.body;
      } else {
        rawHeaders = [
          payload.headers ?? "",
          payload.from ? `From: ${payload.from}` : "",
          payload.subject ? `Subject: ${payload.subject}` : "",
        ].filter(Boolean).join("\n");
        emailBody = payload.text ?? "";
      }
    } else {
      const split = splitRawEmail(rawBody);
      rawHeaders = split.headers;
      emailBody = split.body;
      recipient = req.headers.get("x-recipient") ?? "";
    }

    if (!rawHeaders.trim() && !emailBody.trim()) {
      return errorResponse("invalid_input", 400);
    }

    const parsedHeaders = parseEmailHeaders(rawHeaders);
    let ipReputation: IpReputationResult | null = null;
    if (parsedHeaders.receivedIps.length > 0 && hasConfiguredIpReputationProvider()) {
      try {
        ipReputation = await lookupIpReputation(parsedHeaders.receivedIps[0]);
      } catch {
        ipReputation = null;
      }
    }
    const analysisText = [parsedHeaders.subject ?? "", emailBody].filter(Boolean).join("\n");
    const locale = detectLanguageFromText(analysisText || emailBody);
    const result = analyzeTextPhishing(
      analysisText || rawHeaders,
      "email-header",
      parsedHeaders,
      locale,
      ipReputation,
    );

    const token = extractInboxTokenFromAddress(recipient);
    let stored = false;
    if (token) {
      const tokenHash = await sha256Hex(token);
      stored = await storeForwardedScan(tokenHash, result);
    }

    const replied = sender ? await sendEmailVerdictReply(sender, result) : false;

    // Raw email contents are discarded immediately; only anonymized risk metadata is logged.
    log("info", "email-inbound processed", { requestId, risk: result.risk, stored, replied });
    return jsonResponse({ ok: true, risk: result.risk, stored, replied, result }, 200);
  } catch (e) {
    log("error", "email-inbound failed", { requestId, error: String(e) });
    return errorResponse("internal_error", 500);
  }
});

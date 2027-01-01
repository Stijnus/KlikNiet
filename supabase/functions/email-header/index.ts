import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";
import { parseEmailHeaders } from "../_shared/email-parser.ts";

Deno.serve(async (req) => {
  const requestId = createRequestId();

  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
      },
    });
  }

  if (req.method !== "POST") {
    return errorResponse("method_not_allowed", 405);
  }

  const unavailable = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, fromDisplayName: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], receivedIps: [], xMailer: null,
    error: "email_header_unavailable",
  };

  const rate = checkClientRateLimit(req, "email-header", 20, 120, 60_000);
  if (!rate.allowed) {
    log("warn", "email-header rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const validated = validateStringField(body, "headers", 50000);

    if (!validated.ok) {
      log("warn", "email-header invalid input", { requestId, error: validated.error });
      return errorResponse(validated.error, validated.status);
    }

    const parsed = parseEmailHeaders(validated.value);

    log("info", "email-header complete", {
      requestId,
      spf: parsed.spf,
      dkim: parsed.dkim,
      dmarc: parsed.dmarc,
      fromDomain: parsed.fromDomain,
    });
    return jsonResponse({
      spf: parsed.spf,
      dkim: parsed.dkim,
      dmarc: parsed.dmarc,
      fromDomain: parsed.fromDomain,
      fromDisplayName: parsed.fromDisplayName,
      replyToDomain: parsed.replyToDomain,
      returnPathDomain: parsed.returnPathDomain,
      receivedCountries: parsed.receivedCountries,
      receivedIps: parsed.receivedIps,
      xMailer: parsed.xMailer,
      error: null,
    }, 200);
  } catch (e) {
    log("error", "email-header internal error", { requestId, error: String(e) });
    return jsonResponse(unavailable, 200);
  }
});

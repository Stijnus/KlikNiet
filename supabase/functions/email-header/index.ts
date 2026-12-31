import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";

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

  const unavailable = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, fromDisplayName: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null,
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

    const rawHeaders = validated.value;

    // Parse top-most Authentication-Results, falling back to ARC-Authentication-Results
    const authResultsMatch =
      rawHeaders.match(/^Authentication-Results:[^\n]*(?:\n[ \t][^\n]*)*/im) ??
      rawHeaders.match(/^ARC-Authentication-Results:[^\n]*(?:\n[ \t][^\n]*)*/im);
    const authBlock = authResultsMatch ? authResultsMatch[0] : "";

    function extractAuth(field: string): string | null {
      const m = authBlock.match(new RegExp(`${field}=(\\S+)`, "i"));
      return m ? m[1].toLowerCase().replace(/;$/, "") : null;
    }

    const spfRaw = extractAuth("spf");
    const dkimRaw = extractAuth("dkim");
    const dmarcRaw = extractAuth("dmarc");

    type SpfValue = "pass" | "fail" | "softfail" | "neutral" | "none" | null;
    type DkimValue = "pass" | "fail" | "none" | null;
    type DmarcValue = "pass" | "fail" | "none" | null;

    const VALID_SPF: SpfValue[] = ["pass", "fail", "softfail", "neutral", "none"];
    const VALID_DKIM: DkimValue[] = ["pass", "fail", "none"];
    const VALID_DMARC: DmarcValue[] = ["pass", "fail", "none"];

    const spf: SpfValue = VALID_SPF.includes(spfRaw as SpfValue) ? (spfRaw as SpfValue) : null;
    const dkim: DkimValue = VALID_DKIM.includes(dkimRaw as DkimValue) ? (dkimRaw as DkimValue) : null;
    const dmarc: DmarcValue = VALID_DMARC.includes(dmarcRaw as DmarcValue) ? (dmarcRaw as DmarcValue) : null;

    function extractDomain(headerName: string): string | null {
      const lineMatch = rawHeaders.match(new RegExp(`^${headerName}:(.*)$`, "im"));
      if (!lineMatch) return null;
      const emailMatch = lineMatch[1].match(/<([^>]+)>/) || lineMatch[1].match(/\S+@\S+/);
      if (!emailMatch) return null;
      const email = (emailMatch[1] ?? emailMatch[0]).trim();
      const atIdx = email.lastIndexOf("@");
      if (atIdx < 0) return null;
      return email.slice(atIdx + 1).trim().toLowerCase();
    }

    function extractDisplayName(): string | null {
      const lineMatch = rawHeaders.match(/^From:(.*)$/im);
      if (!lineMatch) return null;
      const bracketIdx = lineMatch[1].indexOf("<");
      if (bracketIdx <= 0) return null;
      const rawName = lineMatch[1].slice(0, bracketIdx).trim().replace(/^["']+|["']+$/g, "").trim();
      return rawName.length > 0 ? rawName : null;
    }

    const fromDomain = extractDomain("From");
    const fromDisplayName = extractDisplayName();
    const replyToDomain = extractDomain("Reply-To");
    const returnPathDomain = extractDomain("Return-Path");

    // Relay geolocation is omitted: it is not needed to inspect authentication headers.
    const receivedCountries: string[] = [];

    const xMailerMatch = rawHeaders.match(/^X-Mailer:(.*)$/im);
    const xMailer = xMailerMatch ? xMailerMatch[1].trim() : null;

    log("info", "email-header complete", { requestId, spf, dkim, dmarc, fromDomain });
    return jsonResponse({
      spf, dkim, dmarc,
      fromDomain, fromDisplayName, replyToDomain, returnPathDomain,
      receivedCountries, xMailer,
      error: null,
    }, 200);
  } catch (e) {
    log("error", "email-header internal error", { requestId, error: String(e) });
    return jsonResponse(unavailable, 200);
  }
});

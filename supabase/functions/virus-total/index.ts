import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";

function urlToBase64Id(url: string): string {
  const bytes = new TextEncoder().encode(url);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const encoded = btoa(binary);
  return encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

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

  const errorResponseBody = {
    maliciousCount: null,
    suspiciousCount: null,
    totalVendors: null,
    error: "virustotal_unavailable",
  };

  const rate = checkClientRateLimit(req, "virus-total", 10, 60, 60_000);
  if (!rate.allowed) {
    log("warn", "virus-total rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const validated = validateStringField(body, "url", 2048);

    if (!validated.ok) {
      log("warn", "virus-total invalid input", { requestId, error: validated.error });
      return errorResponse(validated.error, validated.status);
    }

    const apiKey = Deno.env.get("VIRUSTOTAL_API_KEY");
    if (!apiKey) {
      log("error", "virus-total missing API key", { requestId });
      return jsonResponse(errorResponseBody, 200);
    }

    const urlId = urlToBase64Id(validated.value);
    log("info", "virus-total checking URL", { requestId });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    let response: Response;
    try {
      response = await fetch(
        `https://www.virustotal.com/api/v3/urls/${urlId}`,
        {
          signal: controller.signal,
          headers: { "x-apikey": apiKey },
        },
      );
    } catch (e) {
      clearTimeout(timeout);
      log("error", "virus-total fetch failed", { requestId, error: String(e) });
      return jsonResponse(errorResponseBody, 200);
    }
    clearTimeout(timeout);

    if (response.status === 404) {
      log("info", "virus-total URL not yet scanned", { requestId });
      return jsonResponse({ maliciousCount: 0, suspiciousCount: 0, totalVendors: 0, error: null }, 200);
    }

    if (!response.ok) {
      log("warn", "virus-total API non-ok", { requestId, status: response.status });
      return jsonResponse(errorResponseBody, 200);
    }

    const data = await response.json();
    const stats = data?.data?.attributes?.last_analysis_stats;

    if (!stats) {
      log("warn", "virus-total no stats in response", { requestId });
      return jsonResponse(errorResponseBody, 200);
    }

    const maliciousCount = stats.malicious ?? 0;
    const suspiciousCount = stats.suspicious ?? 0;
    const totalVendors =
      (stats.malicious ?? 0) + (stats.suspicious ?? 0) +
      (stats.harmless ?? 0) + (stats.undetected ?? 0);

    log("info", "virus-total complete", { requestId, maliciousCount, totalVendors });
    return jsonResponse({ maliciousCount, suspiciousCount, totalVendors, error: null }, 200);
  } catch (e) {
    log("error", "virus-total internal error", { requestId, error: String(e) });
    return jsonResponse(errorResponseBody, 200);
  }
});

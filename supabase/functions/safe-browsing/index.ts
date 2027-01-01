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

  if (req.method !== "POST") {
    return errorResponse("method_not_allowed", 405);
  }

  const rate = checkClientRateLimit(req, "safe-browsing", 30, 180, 60_000);
  if (!rate.allowed) {
    log("warn", "safe-browsing rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const validated = validateStringField(body, "url", 2048);

    if (!validated.ok) {
      log("warn", "safe-browsing invalid input", { requestId, error: validated.error });
      return errorResponse(validated.error, validated.status);
    }

    const apiKey = Deno.env.get("GOOGLE_SAFE_BROWSING_API_KEY");
    if (!apiKey) {
      log("error", "safe-browsing missing API key", { requestId });
      return jsonResponse({ threats: [], error: "safe_browsing_unavailable" }, 200);
    }

    log("info", "safe-browsing checking URL", { requestId });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let response: Response;
    try {
      response = await fetch(
        `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`,
        {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client: { clientId: "klikniet", clientVersion: "1.0" },
            threatInfo: {
              threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
              platformTypes: ["ANY_PLATFORM"],
              threatEntryTypes: ["URL"],
              threatEntries: [{ url: validated.value }],
            },
          }),
        },
      );
    } catch (e) {
      clearTimeout(timeout);
      log("error", "safe-browsing fetch failed", { requestId, error: String(e) });
      return jsonResponse({ threats: [], error: "safe_browsing_unavailable" }, 200);
    }
    clearTimeout(timeout);

    if (!response.ok) {
      const failure = await response.json().catch(() => null);
      const reason = failure?.error?.details?.find((detail: { reason?: string }) => detail.reason)?.reason;
      log("warn", "safe-browsing API non-ok", {
        requestId, status: response.status,
        reason: typeof reason === "string" && /^[A-Z_]{1,80}$/.test(reason) ? reason : "UNKNOWN",
      });
      return jsonResponse({ threats: [], error: "safe_browsing_unavailable" }, 200);
    }

    const data = await response.json();
    const threats: string[] = [];
    if (data.matches && Array.isArray(data.matches)) {
      for (const match of data.matches) {
        if (match.threatType && !threats.includes(match.threatType)) {
          threats.push(match.threatType);
        }
      }
    }

    log("info", "safe-browsing complete", { requestId, threatCount: threats.length });
    return jsonResponse({ threats, error: null }, 200);
  } catch (e) {
    log("error", "safe-browsing internal error", { requestId, error: String(e) });
    return jsonResponse({ threats: [], error: "safe_browsing_unavailable" }, 200);
  }
});

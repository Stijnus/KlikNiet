import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  CORS_ALLOW_HEADERS,
} from "../_shared/hardening.ts";
import {
  isValidIpSyntax,
  isPrivateOrReservedIp,
  lookupIpReputation,
} from "../_shared/ip-reputation.ts";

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

  const rate = checkClientRateLimit(req, "ip-reputation", 20, 120, 60_000);
  if (!rate.allowed) {
    log("warn", "ip-reputation rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const validated = validateStringField(body, "ip", 64);
    if (!validated.ok) {
      log("warn", "ip-reputation invalid input", { requestId, error: validated.error });
      return errorResponse(validated.error, validated.status);
    }

    if (!isValidIpSyntax(validated.value)) {
      return errorResponse("invalid_ip", 400);
    }

    if (isPrivateOrReservedIp(validated.value)) {
      return errorResponse("private_ip", 400);
    }

    const result = await lookupIpReputation(validated.value);
    log("info", "ip-reputation complete", {
      requestId,
      providersUsed: result.providersUsed,
      hasError: result.error !== null,
    });
    return jsonResponse(result, 200);
  } catch (e) {
    log("error", "ip-reputation internal error", { requestId, error: e instanceof Error ? e.name : "unknown" });
    return jsonResponse(
      {
        ip: "",
        providersUsed: [],
        fraudScore: null,
        abuseConfidenceScore: null,
        abuseReports: null,
        isProxy: false,
        isVpn: false,
        isTor: false,
        isBlacklisted: false,
        greyNoiseClassification: null,
        greyNoiseNoise: false,
        greyNoiseRiot: false,
        countryCode: null,
        isp: null,
        error: "ip_reputation_unavailable",
      },
      200,
    );
  }
});

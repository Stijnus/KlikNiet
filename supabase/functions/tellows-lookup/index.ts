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

  const noData = { score: null, callType: null, numComments: null, error: null };
  const unavailable = { score: null, callType: null, numComments: null, error: "tellows_unavailable" };

  const rate = checkClientRateLimit(req, "tellows", 30, 120, 60_000);
  if (!rate.allowed) {
    log("warn", "tellows rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const validated = validateStringField(body, "phone", 30);

    if (!validated.ok) {
      log("warn", "tellows invalid input", { requestId, error: validated.error });
      return errorResponse(validated.error, validated.status);
    }

    const phoneClean = validated.value.replace(/^\+/, "");
    const ipqsKey = Deno.env.get("IPQS_API_KEY")?.trim();

    if (ipqsKey) {
      log("info", "ipqs looking up phone", { requestId });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const phoneE164 = validated.value.startsWith("+") ? validated.value : `+${phoneClean}`;
      let response: Response;
      try {
        response = await fetch(
          `https://www.ipqualityscore.com/api/json/phone/${encodeURIComponent(ipqsKey)}/${encodeURIComponent(phoneE164)}?country[]=BE&country[]=NL&country[]=LU`,
          {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          },
        );
      } catch (e) {
        clearTimeout(timeout);
        log("error", "ipqs fetch failed", { requestId, error: e instanceof Error ? e.name : "unknown" });
        return jsonResponse(unavailable, 200);
      }
      clearTimeout(timeout);

      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        log("warn", "ipqs API non-ok", { requestId, status: response.status });
        return jsonResponse(unavailable, 200);
      }

      const data = await response.json();
      if (!data || data.success === false) {
        log("warn", "ipqs API returned failure", {
          requestId,
          detail: typeof data?.message === "string" ? data.message.slice(0, 120) : "unknown",
        });
        return jsonResponse(unavailable, 200);
      }

      if (data.valid === false) {
        log("info", "ipqs number invalid", { requestId });
        return jsonResponse(
          {
            provider: "ipqs",
            score: null,
            callType: null,
            numComments: null,
            fraudScore: null,
            isVoip: false,
            isSpammer: false,
            recentAbuse: false,
            isRisky: false,
            carrier: null,
            error: null,
          },
          200,
        );
      }

      const fraudScore =
        typeof data.fraud_score === "number"
          ? Math.max(0, Math.min(100, Math.round(data.fraud_score)))
          : null;
      const isSpammer = data.spammer === true;
      const recentAbuse = data.recent_abuse === true;
      const isRisky = data.risky === true;
      const isVoip = data.VOIP === true;
      const rawCarrier = typeof data.carrier === "string" ? data.carrier.trim() : "";
      const carrier = rawCarrier && rawCarrier.toUpperCase() !== "N/A" ? rawCarrier : null;

      let score: number | null;
      let callType: string | null;
      if (recentAbuse || isSpammer || (fraudScore !== null && fraudScore >= 85)) {
        score = fraudScore !== null ? Math.max(8, Math.min(10, Math.round(fraudScore / 10))) : 9;
        callType = recentAbuse ? "Scam call" : "Nuisance call";
      } else if (isRisky || (fraudScore !== null && fraudScore >= 75)) {
        score = 7;
        callType = "Nuisance call";
      } else if (isVoip || (fraudScore !== null && fraudScore >= 50)) {
        score = 5;
        callType = null;
      } else {
        score = fraudScore !== null ? Math.max(1, Math.min(3, Math.round(fraudScore / 25) || 1)) : null;
        callType = null;
      }

      log("info", "ipqs complete", { requestId, fraudScore, isSpammer, recentAbuse, isVoip });
      return jsonResponse(
        {
          provider: "ipqs",
          score,
          callType,
          numComments: null,
          fraudScore,
          isVoip,
          isSpammer,
          recentAbuse,
          isRisky,
          carrier,
          error: null,
        },
        200,
      );
    }

    const apiKey = Deno.env.get("TELLOWS_API_KEY");
    const partner = Deno.env.get("TELLOWS_PARTNER");
    if (!apiKey || !partner || partner === "test") {
      log("error", "tellows missing production credentials", { requestId });
      return jsonResponse(unavailable, 200);
    }

    log("info", "tellows looking up phone", { requestId });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let response: Response;
    try {
      response = await fetch(
        `https://www.tellows.de/api/v1/json/${encodeURIComponent(phoneClean)}?partner=${encodeURIComponent(partner)}&password=${encodeURIComponent(apiKey)}`,
        {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        },
      );
    } catch (e) {
      clearTimeout(timeout);
      log("error", "tellows fetch failed", { requestId, error: e instanceof Error ? e.name : "unknown" });
      return jsonResponse(unavailable, 200);
    }
    clearTimeout(timeout);

    if (!response.ok) {
      if (response.status === 404) {
        log("info", "tellows number not found", { requestId });
        return jsonResponse({ provider: "tellows", ...noData }, 200);
      }
      log("warn", "tellows API non-ok", { requestId, status: response.status });
      return jsonResponse(unavailable, 200);
    }

    const data = await response.json();
    const tellows = data?.tellows;
    if (!tellows) {
      log("info", "tellows no data in response", { requestId });
      return jsonResponse({ provider: "tellows", ...noData }, 200);
    }

    const score = typeof tellows.score === "number" ? tellows.score : null;
    const callType = typeof tellows.scoreName === "string" ? tellows.scoreName : null;
    const numComments = typeof tellows.numComments === "number" ? tellows.numComments : null;

    if (score === 0 && (!numComments || numComments === 0)) {
      log("info", "tellows score 0 with no comments", { requestId });
      return jsonResponse({ provider: "tellows", ...noData }, 200);
    }

    log("info", "tellows complete", { requestId, score, numComments });
    return jsonResponse({ provider: "tellows", score, callType, numComments, error: null }, 200);
  } catch (e) {
    log("error", "tellows internal error", { requestId, error: e instanceof Error ? e.name : "unknown" });
    return jsonResponse(unavailable, 200);
  }
});

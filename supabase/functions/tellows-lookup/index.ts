import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkRateLimit,
} from "../_shared/hardening.ts";

Deno.serve(async (req) => {
  const requestId = createRequestId();

  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
      },
    });
  }

  const noData = { score: null, callType: null, numComments: null, error: null };
  const unavailable = { score: null, callType: null, numComments: null, error: "tellows_unavailable" };

  const rate = checkRateLimit("tellows", 60, 60_000);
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

    const apiKey = Deno.env.get("TELLOWS_API_KEY");
    const partner = Deno.env.get("TELLOWS_PARTNER");
    if (!apiKey || !partner || partner === "test") {
      log("error", "tellows missing production credentials", { requestId });
      return jsonResponse(unavailable, 200);
    }

    const phoneClean = validated.value.replace(/^\+/, "");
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
        return jsonResponse(noData, 200);
      }
      log("warn", "tellows API non-ok", { requestId, status: response.status });
      return jsonResponse(unavailable, 200);
    }

    const data = await response.json();
    const tellows = data?.tellows;
    if (!tellows) {
      log("info", "tellows no data in response", { requestId });
      return jsonResponse(noData, 200);
    }

    const score = typeof tellows.score === "number" ? tellows.score : null;
    const callType = typeof tellows.scoreName === "string" ? tellows.scoreName : null;
    const numComments = typeof tellows.numComments === "number" ? tellows.numComments : null;

    if (score === 0 && (!numComments || numComments === 0)) {
      log("info", "tellows score 0 with no comments", { requestId });
      return jsonResponse(noData, 200);
    }

    log("info", "tellows complete", { requestId, score, numComments });
    return jsonResponse({ score, callType, numComments, error: null }, 200);
  } catch (e) {
    log("error", "tellows internal error", { requestId, error: e instanceof Error ? e.name : "unknown" });
    return jsonResponse(unavailable, 200);
  }
});

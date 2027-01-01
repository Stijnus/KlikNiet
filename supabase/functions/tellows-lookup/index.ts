import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const CACHE_TIMEOUT_MS = 1500;
const CACHE_TTL_CLEAN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days for low-risk / clean numbers
const CACHE_TTL_RISKY_MS = 24 * 60 * 60 * 1000; // 24 hours for risky / flagged numbers

interface PhoneReputationPayload {
  provider: "ipqs" | "tellows";
  score: number | null;
  callType: string | null;
  numComments: number | null;
  fraudScore?: number | null;
  isVoip?: boolean;
  isSpammer?: boolean;
  recentAbuse?: boolean;
  isRisky?: boolean;
  carrier?: string | null;
  error: null;
}

function getCacheConfig(): { supabaseUrl: string; serviceKey: string } | null {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!supabaseUrl || !serviceKey) return null;
  return { supabaseUrl, serviceKey };
}

async function readCache(phoneHash: string, requestId: string): Promise<PhoneReputationPayload | null> {
  const cfg = getCacheConfig();
  if (!cfg) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CACHE_TIMEOUT_MS);
  try {
    const nowIso = encodeURIComponent(new Date().toISOString());
    const res = await fetch(
      `${cfg.supabaseUrl}/rest/v1/phone_reputation_cache` +
        `?phone_hash=eq.${encodeURIComponent(phoneHash)}` +
        `&expires_at=gt.${nowIso}` +
        `&select=payload&limit=1`,
      {
        signal: controller.signal,
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
          Accept: "application/json",
        },
      },
    );
    clearTimeout(timeout);
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return null;
    }
    const rows = (await res.json()) as Array<{ payload?: PhoneReputationPayload }>;
    const cached = rows?.[0]?.payload;
    if (cached && typeof cached === "object" && (cached.provider === "ipqs" || cached.provider === "tellows")) {
      return cached;
    }
    return null;
  } catch (e) {
    clearTimeout(timeout);
    log("warn", "phone reputation cache read failed", {
      requestId,
      error: e instanceof Error ? e.name : "unknown",
    });
    return null;
  }
}

async function writeCache(
  phoneHash: string,
  payload: PhoneReputationPayload,
  requestId: string,
): Promise<void> {
  const cfg = getCacheConfig();
  if (!cfg) return;

  const isFlagged = Boolean(
    payload.recentAbuse ||
      payload.isSpammer ||
      payload.isRisky ||
      payload.isVoip ||
      (typeof payload.fraudScore === "number" && payload.fraudScore >= 50) ||
      (typeof payload.score === "number" && payload.score >= 4),
  );
  const ttlMs = isFlagged ? CACHE_TTL_RISKY_MS : CACHE_TTL_CLEAN_MS;
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CACHE_TIMEOUT_MS);
  try {
    const res = await fetch(
      `${cfg.supabaseUrl}/rest/v1/phone_reputation_cache?on_conflict=phone_hash`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          phone_hash: phoneHash,
          provider: payload.provider,
          payload,
          expires_at: expiresAt,
        }),
      },
    );
    clearTimeout(timeout);
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      log("warn", "phone reputation cache write non-ok", { requestId, status: res.status });
    }
  } catch (e) {
    clearTimeout(timeout);
    log("warn", "phone reputation cache write failed", {
      requestId,
      error: e instanceof Error ? e.name : "unknown",
    });
  }
}

async function lookupIpqs(
  ipqsKey: string,
  phoneE164: string,
  requestId: string,
): Promise<PhoneReputationPayload | null> {
  log("info", "ipqs looking up phone", { requestId });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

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
    return null;
  }
  clearTimeout(timeout);

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    log("warn", "ipqs API non-ok", { requestId, status: response.status });
    return null;
  }

  const data = await response.json();
  if (!data || data.success === false) {
    log("warn", "ipqs API returned failure", {
      requestId,
      detail: typeof data?.message === "string" ? data.message.slice(0, 120) : "unknown",
    });
    return null;
  }

  if (data.valid === false) {
    log("info", "ipqs number invalid", { requestId });
    return {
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
    };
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
  return {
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
  };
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
    const phoneE164 = `+${phoneClean}`;
    const phoneHash = await sha256Hex(phoneE164);

    const cached = await readCache(phoneHash, requestId);
    if (cached) {
      log("info", "phone reputation cache hit", { requestId, provider: cached.provider });
      return jsonResponse(cached, 200);
    }

    const ipqsKey = Deno.env.get("IPQS_API_KEY")?.trim();
    if (ipqsKey) {
      const ipqsResult = await lookupIpqs(ipqsKey, phoneE164, requestId);
      if (ipqsResult) {
        await writeCache(phoneHash, ipqsResult, requestId);
        return jsonResponse(ipqsResult, 200);
      }
      log("info", "ipqs unavailable, checking tellows fallback", { requestId });
    }

    const apiKey = Deno.env.get("TELLOWS_API_KEY");
    const partner = Deno.env.get("TELLOWS_PARTNER");
    if (!apiKey || !partner || partner === "test") {
      if (!ipqsKey) {
        log("error", "tellows missing production credentials", { requestId });
      }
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
        const result: PhoneReputationPayload = { provider: "tellows", ...noData };
        await writeCache(phoneHash, result, requestId);
        return jsonResponse(result, 200);
      }
      log("warn", "tellows API non-ok", { requestId, status: response.status });
      return jsonResponse(unavailable, 200);
    }

    const data = await response.json();
    const tellows = data?.tellows;
    if (!tellows) {
      log("info", "tellows no data in response", { requestId });
      const result: PhoneReputationPayload = { provider: "tellows", ...noData };
      await writeCache(phoneHash, result, requestId);
      return jsonResponse(result, 200);
    }

    const score = typeof tellows.score === "number" ? tellows.score : null;
    const callType = typeof tellows.scoreName === "string" ? tellows.scoreName : null;
    const numComments = typeof tellows.numComments === "number" ? tellows.numComments : null;

    if (score === 0 && (!numComments || numComments === 0)) {
      log("info", "tellows score 0 with no comments", { requestId });
      const result: PhoneReputationPayload = { provider: "tellows", ...noData };
      await writeCache(phoneHash, result, requestId);
      return jsonResponse(result, 200);
    }

    log("info", "tellows complete", { requestId, score, numComments });
    const result: PhoneReputationPayload = { provider: "tellows", score, callType, numComments, error: null };
    await writeCache(phoneHash, result, requestId);
    return jsonResponse(result, 200);
  } catch (e) {
    log("error", "tellows internal error", { requestId, error: e instanceof Error ? e.name : "unknown" });
    return jsonResponse(unavailable, 200);
  }
});

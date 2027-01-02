import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  CORS_ALLOW_HEADERS,
} from "../_shared/hardening.ts";
import {
  MAX_SUBSCRIBE_BODY_BYTES,
  validateSubscriptionPayload,
} from "../_shared/alert-notifications.ts";

const RATE_LIMIT_PER_IP = 10;
const RATE_LIMIT_GLOBAL = 120;
const RATE_LIMIT_WINDOW_MS = 60_000;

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

  const rate = checkClientRateLimit(
    req,
    "subscribe-alerts",
    RATE_LIMIT_PER_IP,
    RATE_LIMIT_GLOBAL,
    RATE_LIMIT_WINDOW_MS,
  );
  if (!rate.allowed) {
    log("warn", "subscribe-alerts rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const declared = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(declared) && declared > MAX_SUBSCRIBE_BODY_BYTES) {
        return errorResponse("payload_too_large", 413);
      }
    }

    const rawText = await req.text();
    const byteLength = new TextEncoder().encode(rawText).length;
    if (byteLength > MAX_SUBSCRIBE_BODY_BYTES) {
      return errorResponse("payload_too_large", 413);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return errorResponse("invalid_input", 400);
    }

    const validated = validateSubscriptionPayload(parsed);
    if (!validated.ok) {
      log("warn", "subscribe-alerts invalid payload", {
        requestId,
        error: validated.error,
      });
      return errorResponse(validated.error, validated.status);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      log("error", "subscribe-alerts missing Supabase service credentials", { requestId });
      return errorResponse("subscription_unavailable", 503);
    }

    const serviceHeaders = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    };
    const request = validated.value;

    if (request.action === "unsubscribe") {
      const deleteRes = await fetch(
        `${supabaseUrl}/rest/v1/push_tokens?token=eq.${encodeURIComponent(request.token)}`,
        {
          method: "DELETE",
          headers: {
            ...serviceHeaders,
            Prefer: "return=minimal",
          },
        },
      );
      if (!deleteRes.ok) {
        log("warn", "subscribe-alerts unsubscribe failed", {
          requestId,
          status: deleteRes.status,
        });
        return errorResponse("subscription_unavailable", 503);
      }
      log("info", "subscribe-alerts unsubscribed", { requestId });
      return jsonResponse({ ok: true }, 200);
    }

    const row = {
      token: request.token,
      platform: request.platform,
      locale: request.locale,
      preferences: request.preferences,
      enabled: request.preferences.enabled,
      updated_at: new Date().toISOString(),
    };
    const upsertRes = await fetch(
      `${supabaseUrl}/rest/v1/push_tokens?on_conflict=token`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...serviceHeaders,
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(row),
      },
    );
    if (!upsertRes.ok) {
      log("warn", "subscribe-alerts upsert failed", {
        requestId,
        status: upsertRes.status,
      });
      return errorResponse("subscription_unavailable", 503);
    }

    log("info", "subscribe-alerts upserted", {
      requestId,
      platform: request.platform,
      locale: request.locale,
      enabled: request.preferences.enabled,
    });
    return jsonResponse({ ok: true }, 200);
  } catch (e) {
    log("error", "subscribe-alerts failed", { requestId, error: String(e) });
    return errorResponse("subscription_unavailable", 503);
  }
});

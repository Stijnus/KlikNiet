import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  CORS_ALLOW_HEADERS,
} from "../_shared/hardening.ts";
import { sha256Hex } from "../_shared/email-parser.ts";

const TOKEN_REGEX = /^[a-zA-Z0-9_-]{16,64}$/;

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

  const rate = checkClientRateLimit(req, "forwarded-scans", 30, 180, 60_000);
  if (!rate.allowed) {
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json() as Record<string, unknown>;
    const tokenValidated = validateStringField(body, "token", 64);
    if (!tokenValidated.ok || !TOKEN_REGEX.test(tokenValidated.value)) {
      return errorResponse("invalid_token", 400);
    }

    const action = body["action"] === "consume" ? "consume" : "list";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      return jsonResponse({ scans: [], error: "forwarded_scans_unavailable" }, 200);
    }

    const tokenHash = await sha256Hex(tokenValidated.value);
    const nowIso = encodeURIComponent(new Date().toISOString());
    const queryUrl =
      `${supabaseUrl}/rest/v1/forwarded_scans` +
      `?token_hash=eq.${encodeURIComponent(tokenHash)}` +
      `&expires_at=gt.${nowIso}` +
      `&select=id,channel,risk,result,created_at` +
      `&order=created_at.desc&limit=20`;

    const res = await fetch(queryUrl, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    });

    if (!res.ok) {
      log("warn", "forwarded-scans query failed", { requestId, status: res.status });
      return jsonResponse({ scans: [], error: "forwarded_scans_unavailable" }, 200);
    }

    const rows = await res.json() as Array<{
      id: string;
      channel: string;
      risk: string;
      result: Record<string, unknown>;
      created_at: string;
    }>;

    if (action === "consume" && rows.length > 0) {
      const ids = rows.map((row) => encodeURIComponent(row.id)).join(",");
      await fetch(`${supabaseUrl}/rest/v1/forwarded_scans?id=in.(${ids})`, {
        method: "DELETE",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      }).catch(() => {});
    }

    log("info", "forwarded-scans fetched", { requestId, count: rows.length, action });
    return jsonResponse({
      scans: rows.map((row) => row.result),
      error: null,
    }, 200);
  } catch (e) {
    log("error", "forwarded-scans failed", { requestId, error: String(e) });
    return jsonResponse({ scans: [], error: "forwarded_scans_unavailable" }, 200);
  }
});

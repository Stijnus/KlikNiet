import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";

const allowedEvents = new Set([
  "scan_started",
  "scan_completed",
  "scan_failed",
  "permission_denied",
  "backend_unavailable",
  "result_screen_reached",
  "report_submitted",
]);

const allowedKinds = new Set(["link", "phone", "screenshot", "message", "qr", "email-header"]);
const allowedRisks = new Set(["low", "caution", "suspicious", "high_risk"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

function buildAnalyticsRow(body: Record<string, unknown>) {
  const installId = cleanString(body.install_id, 80);
  const event = cleanString(body.event, 80);
  const appVersion = cleanString(body.app_version, 40);

  if (!installId || !event || !allowedEvents.has(event) || !appVersion) {
    return null;
  }

  const kind = cleanString(body.kind, 40);
  const risk = cleanString(body.risk, 40);
  const provider = cleanString(body.provider, 80);
  const error = cleanString(body.error, 80);

  if (kind && !allowedKinds.has(kind)) return null;
  if (risk && !allowedRisks.has(risk)) return null;

  return {
    install_id: installId,
    app_version: appVersion,
    timestamp: new Date().toISOString(),
    event,
    kind,
    risk,
    provider,
    error,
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

  const rate = checkClientRateLimit(req, "analytics", 60, 300, 60_000);
  if (!rate.allowed) {
    log("warn", "analytics rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    if (!isRecord(body)) {
      return errorResponse("invalid_input", 400);
    }

    const row = buildAnalyticsRow(body);
    if (!row) {
      log("warn", "analytics invalid input", { requestId });
      return errorResponse("invalid_input", 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      log("error", "analytics missing Supabase service credentials", { requestId });
      return jsonResponse({ ok: false, error: "analytics_unavailable" }, 200);
    }

    const response = await fetch(`${supabaseUrl}/rest/v1/analytics`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
    });

    if (!response.ok) {
      log("warn", "analytics insert failed", { requestId, status: response.status });
      return jsonResponse({ ok: false, error: "analytics_unavailable" }, 200);
    }

    log("info", "analytics event stored", { requestId, event: row.event, scanKind: row.kind });
    return jsonResponse({ ok: true }, 200);
  } catch (e) {
    log("error", "analytics internal error", { requestId, error: String(e) });
    return jsonResponse({ ok: false, error: "analytics_unavailable" }, 200);
  }
});

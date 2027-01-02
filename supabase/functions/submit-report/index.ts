import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  CORS_ALLOW_HEADERS,
} from "../_shared/hardening.ts";

const ALLOWED_SCAN_KINDS = new Set([
  "link",
  "phone",
  "message",
  "qr",
  "screenshot",
  "email-header",
]);
const ALLOWED_RISK_LEVELS = new Set(["low", "caution", "suspicious", "high_risk"]);
const MAX_BODY_BYTES = 32_768;
const MAX_HEADLINE_LEN = 300;
const MAX_SUMMARY_LEN = 1000;
const MAX_INPUT_RAW_LEN = 10_000;
const MAX_REASONS = 20;
const MAX_GLOBAL_REPORTS_PER_5_MIN = 300;

interface SanitizedReason {
  id: string;
  label: string;
  detail: string;
  severity: string;
}

interface ReportInsertRow {
  scan_kind: string;
  risk_level: string;
  headline: string;
  summary: string;
  reasons: SanitizedReason[];
  input_raw: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateReportPayload(
  body: unknown,
): { ok: true; row: ReportInsertRow } | { ok: false; status: number; error: string } {
  if (!isPlainObject(body)) {
    return { ok: false, status: 400, error: "invalid_input" };
  }

  const scanKind = body["scan_kind"];
  if (typeof scanKind !== "string" || !ALLOWED_SCAN_KINDS.has(scanKind)) {
    return { ok: false, status: 400, error: "invalid_input" };
  }

  const riskLevel = body["risk_level"];
  if (typeof riskLevel !== "string" || !ALLOWED_RISK_LEVELS.has(riskLevel)) {
    return { ok: false, status: 400, error: "invalid_input" };
  }

  const headlineRaw = body["headline"];
  if (typeof headlineRaw !== "string") {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  const headline = headlineRaw.trim();
  if (headline.length === 0) {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  if (headline.length > MAX_HEADLINE_LEN) {
    return { ok: false, status: 400, error: "payload_too_large" };
  }

  const summaryRaw = body["summary"];
  if (typeof summaryRaw !== "string") {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  const summary = summaryRaw.trim();
  if (summary.length === 0) {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  if (summary.length > MAX_SUMMARY_LEN) {
    return { ok: false, status: 400, error: "payload_too_large" };
  }

  const inputRaw = body["input_raw"];
  if (typeof inputRaw !== "string") {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  if (inputRaw.length > MAX_INPUT_RAW_LEN) {
    return { ok: false, status: 400, error: "payload_too_large" };
  }

  const reasonsRaw = body["reasons"];
  if (!Array.isArray(reasonsRaw) || reasonsRaw.length > MAX_REASONS) {
    return { ok: false, status: 400, error: "invalid_input" };
  }

  const reasons: SanitizedReason[] = [];
  for (const item of reasonsRaw) {
    if (!isPlainObject(item)) {
      return { ok: false, status: 400, error: "invalid_input" };
    }
    const id = typeof item["id"] === "string" ? item["id"].trim() : "";
    const label = typeof item["label"] === "string" ? item["label"].trim() : null;
    const detail = typeof item["detail"] === "string" ? item["detail"].trim() : null;
    const severity = item["severity"];
    if (
      id.length === 0 ||
      id.length > 80 ||
      label === null ||
      label.length > 200 ||
      detail === null ||
      detail.length > 500 ||
      typeof severity !== "string" ||
      !ALLOWED_RISK_LEVELS.has(severity)
    ) {
      return { ok: false, status: 400, error: "invalid_input" };
    }
    reasons.push({ id, label, detail, severity });
  }

  return {
    ok: true,
    row: {
      scan_kind: scanKind,
      risk_level: riskLevel,
      headline,
      summary,
      reasons,
      input_raw: inputRaw,
    },
  };
}

function parseContentRangeTotal(header: string | null): number {
  if (!header) return 0;
  const slash = header.lastIndexOf("/");
  if (slash === -1) return 0;
  const rawTotal = header.slice(slash + 1).trim();
  const parsed = Number.parseInt(rawTotal, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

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

  const rate = checkClientRateLimit(req, "submit-report", 5, 60, 60_000);
  if (!rate.allowed) {
    log("warn", "submit-report rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const declared = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
        return errorResponse("payload_too_large", 413);
      }
    }

    const rawText = await req.text();
    const byteLength = new TextEncoder().encode(rawText).length;
    if (byteLength > MAX_BODY_BYTES) {
      return errorResponse("payload_too_large", 413);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return errorResponse("invalid_input", 400);
    }

    const validated = validateReportPayload(parsed);
    if (!validated.ok) {
      log("warn", "submit-report invalid payload", { requestId, error: validated.error });
      return errorResponse(validated.error, validated.status);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      log("error", "submit-report missing Supabase service credentials", { requestId });
      return errorResponse("report_unavailable", 503);
    }

    // Cold-start-resilient flood guard across all Edge Function isolates.
    const fiveMinutesAgo = encodeURIComponent(new Date(Date.now() - 5 * 60_000).toISOString());
    const countRes = await fetch(
      `${supabaseUrl}/rest/v1/reports?select=id&created_at=gte.${fiveMinutesAgo}`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          Prefer: "count=exact",
          Range: "0-0",
        },
      },
    );
    if (countRes.ok) {
      const recentCount = parseContentRangeTotal(countRes.headers.get("content-range"));
      if (recentCount >= MAX_GLOBAL_REPORTS_PER_5_MIN) {
        log("warn", "submit-report global DB flood guard triggered", { requestId, recentCount });
        return errorResponse("rate_limited", 429, "Retry later");
      }
    } else {
      log("warn", "submit-report count check failed", { requestId, status: countRes.status });
    }

    const insertRes = await fetch(`${supabaseUrl}/rest/v1/reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify(validated.row),
    });

    if (!insertRes.ok) {
      log("warn", "submit-report insert failed", { requestId, status: insertRes.status });
      return errorResponse("report_unavailable", 503);
    }

    log("info", "submit-report stored", {
      requestId,
      scanKind: validated.row.scan_kind,
      riskLevel: validated.row.risk_level,
    });
    return jsonResponse({ ok: true }, 201);
  } catch (e) {
    log("error", "submit-report failed", { requestId, error: String(e) });
    return errorResponse("report_unavailable", 503);
  }
});

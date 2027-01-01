import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  isAuthorizedSyncRequest,
} from "../_shared/hardening.ts";

const OPENPHISH_FEED_URL = "https://openphish.com/feed.txt";
const MAX_ENTRIES = 2000;
const BATCH_SIZE = 250;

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

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!supabaseUrl || !serviceRoleKey) {
    log("error", "sync-threats missing Supabase credentials", { requestId });
    return errorResponse("server_misconfigured", 500);
  }

  if (!isAuthorizedSyncRequest(req, serviceRoleKey, cronSecret)) {
    log("warn", "sync-threats unauthorized request blocked", { requestId });
    return errorResponse("unauthorized", 401);
  }

  const rate = checkClientRateLimit(req, "sync-threats", 2, 2, 600_000);
  if (!rate.allowed) {
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const feedRes = await fetch(OPENPHISH_FEED_URL, {
      signal: controller.signal,
      headers: { "User-Agent": "KlikNiet/1.0 threat sync" },
    });
    clearTimeout(timeout);

    if (!feedRes.ok) {
      log("warn", "sync-threats upstream error", { requestId, status: feedRes.status });
      return errorResponse(`upstream_${feedRes.status}`, 502);
    }

    const text = await feedRes.text();
    const nowIso = new Date().toISOString();
    const seen = new Map<string, { url: string; hostname: string; source: string; last_seen: string }>();

    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || (!line.startsWith("http://") && !line.startsWith("https://"))) continue;
      try {
        const parsed = new URL(line);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
        const normalizedUrl = parsed.toString();
        const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
        if (!hostname || !hostname.includes(".")) continue;
        if (!seen.has(normalizedUrl)) {
          seen.set(normalizedUrl, {
            url: normalizedUrl,
            hostname,
            source: "openphish",
            last_seen: nowIso,
          });
        }
        if (seen.size >= MAX_ENTRIES) break;
      } catch {
        // skip malformed lines
      }
    }

    const rows = [...seen.values()];
    let upserted = 0;

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const upsertRes = await fetch(
        `${supabaseUrl}/rest/v1/threat_indicators?on_conflict=url`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify(batch),
        },
      );
      if (!upsertRes.ok) {
        log("warn", "sync-threats upsert batch failed", { requestId, status: upsertRes.status, offset: i });
      } else {
        upserted += batch.length;
      }
    }

    const cutoffIso = new Date(Date.now() - 14 * 86_400_000).toISOString();
    await fetch(
      `${supabaseUrl}/rest/v1/threat_indicators?last_seen=lt.${encodeURIComponent(cutoffIso)}`,
      {
        method: "DELETE",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          Prefer: "return=minimal",
        },
      },
    ).catch(() => {});

    log("info", "sync-threats complete", { requestId, parsed: rows.length, upserted });
    return jsonResponse({ ok: true, parsed: rows.length, upserted, source: "openphish" }, 200);
  } catch (e) {
    clearTimeout(timeout);
    log("error", "sync-threats failed", { requestId, error: String(e) });
    return errorResponse("sync_failed", 502);
  }
});

import { createRequestId, log, errorResponse, checkRateLimit } from "../_shared/hardening.ts";

const SAFEONWEB_RSS_URL = "https://safeonweb.be/nl/rss";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
};

Deno.serve(async (req) => {
  const requestId = createRequestId();

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (req.method !== "GET") {
    log("warn", "safeonweb-rss method not allowed", { requestId, method: req.method });
    return errorResponse("method_not_allowed", 405);
  }

  const rate = checkRateLimit("safeonweb-rss", 30, 60_000);
  if (!rate.allowed) {
    log("warn", "safeonweb-rss rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    log("info", "safeonweb-rss fetching upstream", { requestId });
    const upstream = await fetch(SAFEONWEB_RSS_URL, {
      signal: controller.signal,
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
        "User-Agent": "KlikNiet/1.0 RSS proxy",
      },
    });

    clearTimeout(timeout);

    if (!upstream.ok) {
      log("warn", "safeonweb-rss upstream error", { requestId, status: upstream.status });
      return errorResponse(`upstream_${upstream.status}`, 502);
    }

    const xml = await upstream.text();
    log("info", "safeonweb-rss success", { requestId, xmlLength: xml.length });

    return new Response(xml, {
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err) {
    clearTimeout(timeout);
    const isTimeout = err instanceof Error && err.name === "AbortError";
    log("error", "safeonweb-rss fetch failed", { requestId, timeout: isTimeout, error: String(err) });
    return errorResponse(isTimeout ? "upstream_timeout" : "upstream_error", 502);
  }
});

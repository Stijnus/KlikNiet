import { createRequestId, log, errorResponse, checkRateLimit } from "../_shared/hardening.ts";

const FEED_URLS: Record<string, string> = {
  economie: "https://news.economie.fgov.be/nl/press_releases.atom",
  afm: "https://www.afm.nl/nl-nl/rss-feed/waarschuwingen-afm",
  politie: "https://rss.politie.nl/rss/algemeen/nb/alle-nieuwsberichten.xml",
  "bee-secure": "https://www.bee-secure.lu/fr/tag/arnaque/feed/",
};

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

  const source = new URL(req.url).searchParams.get("source") ?? "economie";
  if (!Object.hasOwn(FEED_URLS, source)) {
    return errorResponse("invalid_source", 400);
  }

  const rate = checkRateLimit("safeonweb-rss", 30, 60_000);
  if (!rate.allowed) {
    log("warn", "safeonweb-rss rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    log("info", "safeonweb-rss fetching upstream", { requestId, source });
    const upstream = await fetch(FEED_URLS[source], {
      signal: controller.signal,
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
        "User-Agent": "KlikNiet/1.0 RSS proxy",
      },
    });

    if (!upstream.ok) {
      log("warn", "safeonweb-rss upstream error", { requestId, source, status: upstream.status });
      return errorResponse(`upstream_${upstream.status}`, 502);
    }

    const xml = await upstream.text();
    const feedType = xml.match(/^\s*(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<(rss|feed)(?:\s|>)[\s\S]*<\/\1>\s*$/)?.[1];
    if (!feedType) {
      log("warn", "safeonweb-rss invalid upstream feed", { requestId, source });
      return errorResponse("upstream_invalid_feed", 502);
    }
    log("info", "safeonweb-rss success", { requestId, source, xmlLength: xml.length });

    return new Response(xml, {
      headers: {
        ...CORS_HEADERS,
        "Content-Type": `application/${feedType === "feed" ? "atom" : "rss"}+xml; charset=utf-8`,
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    log("error", "safeonweb-rss fetch failed", { requestId, source, timeout: isTimeout, error: String(err) });
    return errorResponse(isTimeout ? "upstream_timeout" : "upstream_error", 502);
  } finally {
    clearTimeout(timeout);
  }
});

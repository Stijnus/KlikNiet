import { createRequestId, log, errorResponse, checkClientRateLimit } from "../_shared/hardening.ts";

const FEED_URLS: Record<string, string> = {
  "safeonweb-nl": "https://safeonweb.be/nl/actueel",
  "safeonweb-fr": "https://safeonweb.be/fr/actualites",
  "safeonweb-en": "https://safeonweb.be/en/news",
  economie: "https://news.economie.fgov.be/nl/press_releases.atom",
  "economie-fr": "https://news.economie.fgov.be/fr/press_releases.atom",
  "fsma-nl": "https://www.fsma.be/nl/warnings",
  "fsma-fr": "https://www.fsma.be/fr/warnings",
  "fsma-en": "https://www.fsma.be/en/warnings",
  "gba-nl": "https://www.gegevensbeschermingsautoriteit.be/burger/nieuws",
  "gba-fr": "https://www.autoriteprotectiondonnees.be/citoyen/actualites",
  "ccb-nl": "https://ccb.belgium.be/nl/news.xml",
  "ccb-fr": "https://ccb.belgium.be/fr/news.xml",
  "bipt-nl": "https://www.bipt.be/gebruikers/zoeken?tgGroup=users&type%5B0%5D=news",
  "bipt-fr": "https://www.ibpt.be/utilisateurs/recherche?tgGroup=users&type%5B0%5D=news",
  "politie-be-nl": "https://www.politie.be/5998/nl/nieuws.rss",
  "politie-be-fr": "https://www.politie.be/5998/fr/actualites.rss",
  fraudehelpdesk: "https://www.fraudehelpdesk.nl/wp-json/wp/v2/false_email?per_page=12",
  afm: "https://www.afm.nl/nl-nl/rss-feed/waarschuwingen-afm",
  politie: "https://rss.politie.nl/rss/algemeen/nb/alle-nieuwsberichten.xml",
  "bee-secure": "https://www.bee-secure.lu/fr/tag/arnaque/feed/",
  "bee-secure-de": "https://www.bee-secure.lu/de/tag/betrug/feed/",
  govcert: "https://govcert.lu/announcements/",
};

const HTML_MARKERS: Record<string, string[]> = {
  "safeonweb-nl": ["news-content", "news-title"],
  "safeonweb-fr": ["news-content", "news-title"],
  "safeonweb-en": ["news-content", "news-title"],
  govcert: ["teaser__headline", "announcements"],
  "fsma-nl": ["views-field-title", "fsma"],
  "fsma-fr": ["views-field-title", "fsma"],
  "fsma-en": ["views-field-title", "fsma"],
  "gba-nl": ["media-title"],
  "gba-fr": ["media-title"],
  "bipt-nl": ["search-results", "list-group-item"],
  "bipt-fr": ["search-results", "list-group-item"],
};

const JSON_SOURCES = new Set(["fraudehelpdesk"]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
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

  const rate = checkClientRateLimit(req, "safeonweb-rss", 30, 180, 60_000);
  if (!rate.allowed) {
    log("warn", "safeonweb-rss rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  const isHtmlSource = Object.hasOwn(HTML_MARKERS, source);
  const isJsonSource = JSON_SOURCES.has(source);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    log("info", "safeonweb-rss fetching upstream", { requestId, source });
    const upstream = await fetch(FEED_URLS[source], {
      signal: controller.signal,
      headers: {
        Accept: isJsonSource
          ? "application/json"
          : isHtmlSource
            ? "text/html"
            : "application/rss+xml, application/atom+xml, application/xml, text/xml",
        "User-Agent": "KlikNiet/1.0 RSS proxy",
      },
    });

    if (!upstream.ok) {
      log("warn", "safeonweb-rss upstream error", { requestId, source, status: upstream.status });
      return errorResponse(`upstream_${upstream.status}`, 502);
    }

    const body = await upstream.text();
    if (isJsonSource) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = null;
      }
      if (!Array.isArray(parsed)) {
        log("warn", "safeonweb-rss invalid upstream json", { requestId, source });
        return errorResponse("upstream_invalid_feed", 502);
      }
      log("info", "safeonweb-rss success", { requestId, source, bodyLength: body.length });
      return new Response(body, {
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (isHtmlSource) {
      const markers = HTML_MARKERS[source];
      const looksValidHtml =
        !/<title>\s*Request Rejected\s*<\/title>/i.test(body) &&
        markers.some((marker) => body.includes(marker));
      if (!looksValidHtml) {
        log("warn", "safeonweb-rss invalid upstream html", { requestId, source });
        return errorResponse("upstream_invalid_feed", 502);
      }
      log("info", "safeonweb-rss success", { requestId, source, bodyLength: body.length });
      return new Response(body, {
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    const feedType = body.match(/^\s*(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<(rss|feed)(?:\s|>)[\s\S]*<\/\1>\s*(?:<!--[\s\S]*?-->\s*)*$/i)?.[1]?.toLowerCase();
    if (!feedType) {
      log("warn", "safeonweb-rss invalid upstream feed", { requestId, source });
      return errorResponse("upstream_invalid_feed", 502);
    }
    log("info", "safeonweb-rss success", { requestId, source, xmlLength: body.length });

    return new Response(body, {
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

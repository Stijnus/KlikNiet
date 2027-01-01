import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";

const SHARED_HOST_DOMAINS = [
  "sites.google.com", "docs.google.com", "drive.google.com", "forms.gle", "google.com",
  "github.io", "gitlab.io", "pages.dev", "workers.dev", "vercel.app", "netlify.app",
  "web.app", "firebaseapp.com", "blogspot.com", "wordpress.com", "wixsite.com",
  "weebly.com", "squarespace.com", "notion.site", "linktr.ee", "canva.site", "carrd.co",
  "bit.ly", "tinyurl.com", "t.co", "is.gd", "rebrand.ly", "cutt.ly", "rb.gy",
  "shorturl.at", "s.id", "lnkd.in", "ow.ly", "t.me", "wa.me", "discord.gg",
  "dropbox.com", "onedrive.live.com", "sharepoint.com", "box.com",
  "s3.amazonaws.com", "storage.googleapis.com", "blob.core.windows.net",
  "azurewebsites.net", "cloudfront.net", "facebook.com", "instagram.com", "youtube.com",
];

function isSharedHostOrShortener(host: string): boolean {
  return SHARED_HOST_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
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

  const unavailable = { urlMatch: false, hostMatch: false, source: null, error: "threat_feed_unavailable" };

  const rate = checkClientRateLimit(req, "threat-lookup", 60, 300, 60_000);
  if (!rate.allowed) {
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const urlCheck = validateStringField(body, "url", 2048);
    const hostCheck = validateStringField(body, "hostname", 256);
    if (!urlCheck.ok || !hostCheck.ok) {
      return errorResponse("invalid_input", 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(unavailable, 200);
    }

    const headers = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    };
    const host = hostCheck.value.toLowerCase().replace(/\.$/, "");
    const normalizedUrl = urlCheck.value;
    const allowHostMatch = !isSharedHostOrShortener(host);

    const urlPromise = fetch(
      `${supabaseUrl}/rest/v1/threat_indicators?select=source&url=eq.${encodeURIComponent(normalizedUrl)}&limit=1`,
      { headers },
    );
    const hostPromise = allowHostMatch
      ? fetch(
          `${supabaseUrl}/rest/v1/threat_indicators?select=source&hostname=eq.${encodeURIComponent(host)}&limit=1`,
          { headers },
        )
      : Promise.resolve(null);

    const [urlRes, hostRes] = await Promise.all([urlPromise, hostPromise]);

    if (!urlRes.ok || (hostRes && !hostRes.ok)) {
      log("warn", "threat-lookup db non-ok", {
        requestId,
        urlStatus: urlRes.status,
        hostStatus: hostRes?.status ?? null,
      });
      return jsonResponse(unavailable, 200);
    }

    const urlRows = await urlRes.json() as Array<{ source?: string }>;
    const hostRows = hostRes ? await hostRes.json() as Array<{ source?: string }> : [];
    const urlMatch = urlRows.length > 0;
    const hostMatch = allowHostMatch && hostRows.length > 0;
    const source = urlRows[0]?.source ?? (hostMatch ? hostRows[0]?.source : null) ?? null;

    log("info", "threat-lookup complete", { requestId, urlMatch, hostMatch, allowHostMatch });
    return jsonResponse({ urlMatch, hostMatch, source, error: null }, 200);
  } catch (e) {
    log("error", "threat-lookup internal error", { requestId, error: String(e) });
    return jsonResponse(unavailable, 200);
  }
});

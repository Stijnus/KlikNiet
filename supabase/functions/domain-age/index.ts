import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";

const MULTI_PART_TLDS = [
  "co.uk", "org.uk", "net.uk", "ac.uk",
  "com.au", "net.au", "org.au",
  "co.za", "co.in", "co.jp", "co.kr", "co.nz",
  "com.br", "com.mx", "com.ar", "com.co",
  "com.tr", "com.sg", "com.hk", "com.my",
];

const NO_PUBLIC_RDAP_TLDS = [".be", ".lu"];

const HOSTNAME_REGEX = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

function extractRegistrableDomain(hostname: string): string | null {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return null;
  if (!HOSTNAME_REGEX.test(host)) return null;
  const parts = host.split(".");
  if (parts.length < 2) return null;
  for (const tld of MULTI_PART_TLDS) {
    if (host.endsWith(`.${tld}`)) {
      const tldParts = tld.split(".").length;
      return parts.slice(-(tldParts + 1)).join(".");
    }
  }
  return parts.slice(-2).join(".");
}

function getRdapUrl(domain: string): string {
  const encoded = encodeURIComponent(domain);
  if (domain.endsWith(".nl")) {
    return `https://rdap.sidn.nl/domain/${encoded}`;
  }
  return `https://rdap.org/domain/${encoded}`;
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

  const rate = checkClientRateLimit(req, "domain-age", 60, 300, 60_000);
  if (!rate.allowed) {
    log("warn", "domain-age rate limited", { requestId });
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const validated = validateStringField(body, "hostname", 256);

    if (!validated.ok) {
      log("warn", "domain-age invalid input", { requestId, error: validated.error });
      return errorResponse(validated.error, validated.status);
    }

    const domain = extractRegistrableDomain(validated.value);
    if (!domain) {
      log("info", "domain-age domain not extractable", { requestId, hostname: validated.value });
      return jsonResponse({ registeredDays: null, registrationDate: null, error: "domain_not_found" }, 200);
    }

    log("info", "domain-age querying RDAP", { requestId, domain });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let rdapResponse: Response;
    try {
      rdapResponse = await fetch(getRdapUrl(domain), {
        signal: controller.signal,
        headers: { Accept: "application/rdap+json" },
      });
    } catch (e) {
      clearTimeout(timeout);
      log("error", "domain-age RDAP fetch failed", { requestId, domain, error: String(e) });
      return jsonResponse({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" }, 200);
    }
    clearTimeout(timeout);

    if (!rdapResponse.ok) {
      log("warn", "domain-age RDAP non-ok", { requestId, domain, status: rdapResponse.status });
      if (rdapResponse.status === 404 && NO_PUBLIC_RDAP_TLDS.some((tld) => domain.endsWith(tld))) {
        return jsonResponse({ registeredDays: null, registrationDate: null, error: null }, 200);
      }
      return jsonResponse({ registeredDays: null, registrationDate: null, error: "domain_not_found" }, 200);
    }

    const rdapData = await rdapResponse.json();
    const events = rdapData.events as Array<{ eventAction: string; eventDate: string }> | undefined;
    const registrationEvent = events?.find((e) => e.eventAction === "registration");

    if (!registrationEvent?.eventDate) {
      log("warn", "domain-age no registration date", { requestId, domain });
      return jsonResponse({ registeredDays: null, registrationDate: null, error: "parse_error" }, 200);
    }

    const registrationDate = new Date(registrationEvent.eventDate);
    if (Number.isNaN(registrationDate.getTime())) {
      log("warn", "domain-age invalid registration date", { requestId, domain });
      return jsonResponse({ registeredDays: null, registrationDate: null, error: "parse_error" }, 200);
    }
    const registeredDays = Math.floor((Date.now() - registrationDate.getTime()) / 86_400_000);

    log("info", "domain-age success", { requestId, domain, registeredDays });
    return jsonResponse({ registeredDays, registrationDate: registrationDate.toISOString(), error: null }, 200);
  } catch (e) {
    log("error", "domain-age internal error", { requestId, error: String(e) });
    return jsonResponse({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" }, 200);
  }
});

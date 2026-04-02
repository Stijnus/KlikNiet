const MULTI_PART_TLDS = [
  "co.uk", "org.uk", "net.uk", "ac.uk",
  "com.au", "net.au", "org.au",
  "co.za", "co.in", "co.jp", "co.kr", "co.nz",
  "com.br", "com.mx", "com.ar", "com.co",
  "com.tr", "com.sg", "com.hk", "com.my",
];

function extractRegistrableDomain(hostname: string): string | null {
  const host = hostname.toLowerCase().replace(/\.$/, "");

  // Skip IP addresses
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return null;
  }

  const parts = host.split(".");
  if (parts.length < 2) {
    return null;
  }

  // Check multi-part TLDs
  for (const tld of MULTI_PART_TLDS) {
    if (host.endsWith(`.${tld}`)) {
      const tldParts = tld.split(".").length;
      const domainParts = parts.slice(-(tldParts + 1));
      return domainParts.join(".");
    }
  }

  // Default: last two parts
  return parts.slice(-2).join(".");
}

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
      },
    });
  }

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json",
  };

  try {
    const { hostname } = await req.json();

    if (!hostname || typeof hostname !== "string") {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "invalid_hostname" }),
        { headers: corsHeaders },
      );
    }

    const domain = extractRegistrableDomain(hostname);

    if (!domain) {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "domain_not_found" }),
        { headers: corsHeaders },
      );
    }

    // Query RDAP with 5s timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let rdapResponse: Response;
    try {
      rdapResponse = await fetch(`https://rdap.org/domain/${domain}`, {
        signal: controller.signal,
        headers: { Accept: "application/rdap+json" },
      });
    } catch {
      clearTimeout(timeout);
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" }),
        { headers: corsHeaders },
      );
    }
    clearTimeout(timeout);

    if (!rdapResponse.ok) {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "domain_not_found" }),
        { headers: corsHeaders },
      );
    }

    const rdapData = await rdapResponse.json();

    // Find registration event
    const events = rdapData.events as Array<{ eventAction: string; eventDate: string }> | undefined;
    const registrationEvent = events?.find((e) => e.eventAction === "registration");

    if (!registrationEvent?.eventDate) {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "parse_error" }),
        { headers: corsHeaders },
      );
    }

    const registrationDate = new Date(registrationEvent.eventDate);
    const now = new Date();
    const registeredDays = Math.floor((now.getTime() - registrationDate.getTime()) / 86_400_000);

    return new Response(
      JSON.stringify({
        registeredDays,
        registrationDate: registrationDate.toISOString(),
        error: null,
      }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(
      JSON.stringify({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" }),
      { headers: corsHeaders },
    );
  }
});

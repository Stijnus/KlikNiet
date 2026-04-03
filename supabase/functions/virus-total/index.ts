function urlToBase64Id(url: string): string {
  const encoded = btoa(url);
  return encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

Deno.serve(async (req) => {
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

  const errorResponse = {
    maliciousCount: null,
    suspiciousCount: null,
    totalVendors: null,
    error: "virustotal_unavailable",
  };

  try {
    const { url } = await req.json();

    if (!url || typeof url !== "string") {
      return new Response(
        JSON.stringify({ ...errorResponse, error: "invalid_url" }),
        { headers: corsHeaders },
      );
    }

    const apiKey = Deno.env.get("VIRUSTOTAL_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }

    const urlId = urlToBase64Id(url);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    let response: Response;
    try {
      response = await fetch(
        `https://www.virustotal.com/api/v3/urls/${urlId}`,
        {
          signal: controller.signal,
          headers: { "x-apikey": apiKey },
        },
      );
    } catch {
      clearTimeout(timeout);
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }
    clearTimeout(timeout);

    // 404 = URL not yet scanned — no data, not an error
    if (response.status === 404) {
      return new Response(
        JSON.stringify({
          maliciousCount: 0,
          suspiciousCount: 0,
          totalVendors: 0,
          error: null,
        }),
        { headers: corsHeaders },
      );
    }

    if (!response.ok) {
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }

    const data = await response.json();
    const stats = data?.data?.attributes?.last_analysis_stats;

    if (!stats) {
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }

    const maliciousCount = stats.malicious ?? 0;
    const suspiciousCount = stats.suspicious ?? 0;
    const totalVendors =
      (stats.malicious ?? 0) +
      (stats.suspicious ?? 0) +
      (stats.harmless ?? 0) +
      (stats.undetected ?? 0);

    return new Response(
      JSON.stringify({ maliciousCount, suspiciousCount, totalVendors, error: null }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(
      JSON.stringify(errorResponse),
      { headers: corsHeaders },
    );
  }
});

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

  try {
    const { url } = await req.json();

    if (!url || typeof url !== "string") {
      return new Response(
        JSON.stringify({ threats: [], error: "invalid_url" }),
        { headers: corsHeaders },
      );
    }

    const apiKey = Deno.env.get("GOOGLE_SAFE_BROWSING_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
        { headers: corsHeaders },
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let response: Response;
    try {
      response = await fetch(
        `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`,
        {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client: { clientId: "klikniet", clientVersion: "1.0" },
            threatInfo: {
              threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
              platformTypes: ["ANY_PLATFORM"],
              threatEntryTypes: ["URL"],
              threatEntries: [{ url }],
            },
          }),
        },
      );
    } catch {
      clearTimeout(timeout);
      return new Response(
        JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
        { headers: corsHeaders },
      );
    }
    clearTimeout(timeout);

    if (!response.ok) {
      return new Response(
        JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
        { headers: corsHeaders },
      );
    }

    const data = await response.json();

    const threats: string[] = [];
    if (data.matches && Array.isArray(data.matches)) {
      for (const match of data.matches) {
        if (match.threatType && !threats.includes(match.threatType)) {
          threats.push(match.threatType);
        }
      }
    }

    return new Response(
      JSON.stringify({ threats, error: null }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(
      JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
      { headers: corsHeaders },
    );
  }
});

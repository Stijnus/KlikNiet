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

  const noData = { score: null, callType: null, numComments: null, error: null };
  const unavailable = { score: null, callType: null, numComments: null, error: "tellows_unavailable" };

  try {
    const { phone } = await req.json();

    if (!phone || typeof phone !== "string") {
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }

    const apiKey = Deno.env.get("TELLOWS_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }

    // Strip leading + for Tellows API (it expects digits only or local format)
    const phoneClean = phone.replace(/^\+/, "");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let response: Response;
    try {
      response = await fetch(
        `https://www.tellows.de/api/v1/json/${phoneClean}?partner=test&password=${apiKey}`,
        {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        },
      );
    } catch {
      clearTimeout(timeout);
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }
    clearTimeout(timeout);

    if (!response.ok) {
      // 404 = number not found = no data
      if (response.status === 404) {
        return new Response(JSON.stringify(noData), { headers: corsHeaders });
      }
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }

    const data = await response.json();

    // Tellows returns { tellows: { score, scoreName, numComments, ... } }
    const tellows = data?.tellows;
    if (!tellows) {
      return new Response(JSON.stringify(noData), { headers: corsHeaders });
    }

    const score = typeof tellows.score === "number" ? tellows.score : null;
    const callType = typeof tellows.scoreName === "string" ? tellows.scoreName : null;
    const numComments = typeof tellows.numComments === "number" ? tellows.numComments : null;

    // score 0 with no comments = no meaningful data
    if (score === 0 && (!numComments || numComments === 0)) {
      return new Response(JSON.stringify(noData), { headers: corsHeaders });
    }

    return new Response(
      JSON.stringify({ score, callType, numComments, error: null }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
  }
});

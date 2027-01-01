import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";
import { createHash } from "node:crypto";

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function loadHandler(
  env: Record<string, string | undefined>,
  fetchImpl: (url: string, init?: RequestInit) => Promise<Response>,
) {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(source, {
    exports: {},
    Response,
    AbortController,
    TextEncoder,
    crypto,
    setTimeout,
    clearTimeout,
    Deno: {
      serve: (callback: typeof handler) => {
        handler = callback;
      },
      env: { get: (name: string) => env[name] },
    },
    require: () => ({ ...hardening, log: () => {} }),
    fetch: fetchImpl,
  });
  return handler;
}

for (const partner of [undefined, "test", "klikniet-partner"]) {
  test(`Tellows requires production partner credentials: ${partner}`, async () => {
    let requested = "";
    const handler = loadHandler(
      { TELLOWS_PARTNER: partner, TELLOWS_API_KEY: "key&value" },
      async (url: string) => {
        requested = url;
        return Response.json({ tellows: { score: 7, numComments: 2 } });
      },
    );
    const response = await handler(
      new Request("https://example.invalid", {
        method: "POST",
        body: JSON.stringify({ phone: "+32470123456" }),
      }),
    );
    const result = await response.json();
    if (partner === "klikniet-partner") {
      assert.equal(new URL(requested).searchParams.get("partner"), partner);
      assert.equal(new URL(requested).searchParams.get("password"), "key&value");
      assert.equal(result.provider, "tellows");
      assert.equal(result.score, 7);
    } else {
      assert.equal(requested, "");
      assert.equal(result.error, "tellows_unavailable");
    }
  });
}

test("IPQS takes precedence over Tellows and maps high-risk fraud response", async () => {
  let requested = "";
  const handler = loadHandler(
    {
      IPQS_API_KEY: "ipqs-secret-key",
      TELLOWS_PARTNER: "klikniet-partner",
      TELLOWS_API_KEY: "tellows-key",
    },
    async (url: string) => {
      requested = url;
      return Response.json({
        success: true,
        valid: true,
        fraud_score: 92,
        spammer: true,
        recent_abuse: true,
        risky: true,
        VOIP: true,
        carrier: "Twilio",
      });
    },
  );
  const response = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      body: JSON.stringify({ phone: "+32470123456" }),
    }),
  );
  const result = await response.json();
  assert.ok(requested.startsWith("https://www.ipqualityscore.com/api/json/phone/"));
  assert.ok(requested.includes("/%2B32470123456"));
  assert.equal(result.provider, "ipqs");
  assert.equal(result.fraudScore, 92);
  assert.equal(result.isSpammer, true);
  assert.equal(result.recentAbuse, true);
  assert.equal(result.isVoip, true);
  assert.equal(result.carrier, "Twilio");
  assert.ok(result.score >= 8);
  assert.equal(result.error, null);
});

test("IPQS returns empty clean result for invalid numbers", async () => {
  const handler = loadHandler(
    { IPQS_API_KEY: "ipqs-secret-key" },
    async () => Response.json({ success: true, valid: false }),
  );
  const response = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      body: JSON.stringify({ phone: "+32470000000" }),
    }),
  );
  const result = await response.json();
  assert.equal(result.provider, "ipqs");
  assert.equal(result.fraudScore, null);
  assert.equal(result.error, null);
});

test("IPQS maps upstream failure to tellows_unavailable when Tellows is not configured", async () => {
  const handler = loadHandler(
    { IPQS_API_KEY: "ipqs-secret-key" },
    async () => Response.json({ success: false, message: "quota exceeded" }),
  );
  const response = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      body: JSON.stringify({ phone: "+32470123456" }),
    }),
  );
  const result = await response.json();
  assert.equal(result.error, "tellows_unavailable");
});

test("IPQS falls back to Tellows when IPQS fails and production Tellows credentials exist", async () => {
  const calls: string[] = [];
  const handler = loadHandler(
    {
      IPQS_API_KEY: "ipqs-secret-key",
      TELLOWS_PARTNER: "klikniet-partner",
      TELLOWS_API_KEY: "tellows-key",
    },
    async (url: string) => {
      calls.push(url);
      if (url.includes("ipqualityscore.com")) {
        return Response.json({ success: false, message: "quota exceeded" });
      }
      return Response.json({ tellows: { score: 8, scoreName: "Scam call", numComments: 12 } });
    },
  );
  const response = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      body: JSON.stringify({ phone: "+32470123456" }),
    }),
  );
  const result = await response.json();
  assert.equal(calls.length, 2);
  assert.ok(calls[0].includes("ipqualityscore.com"));
  assert.ok(calls[1].includes("tellows.de"));
  assert.equal(result.provider, "tellows");
  assert.equal(result.score, 8);
  assert.equal(result.callType, "Scam call");
  assert.equal(result.error, null);
});

test("Phone reputation cache hit returns cached payload without calling upstream", async () => {
  const calls: string[] = [];
  const cachedPayload = {
    provider: "ipqs",
    score: 1,
    callType: null,
    numComments: null,
    fraudScore: 0,
    isVoip: false,
    isSpammer: false,
    recentAbuse: false,
    isRisky: false,
    carrier: "BELGACOM",
    error: null,
  };
  const handler = loadHandler(
    {
      IPQS_API_KEY: "ipqs-secret-key",
      SUPABASE_URL: "https://proj.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "svc-key",
    },
    async (url: string) => {
      calls.push(url);
      if (url.includes("/rest/v1/phone_reputation_cache")) {
        return Response.json([{ payload: cachedPayload }]);
      }
      throw new Error(`Unexpected upstream call: ${url}`);
    },
  );
  const response = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      body: JSON.stringify({ phone: "+3225520011" }),
    }),
  );
  const result = await response.json();
  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes("/rest/v1/phone_reputation_cache"));
  assert.ok(!calls[0].includes("3225520011")); // phone number must be hashed, never raw
  assert.deepEqual(result, cachedPayload);
});

test("Phone reputation cache miss stores hashed phone result with 7d TTL for clean numbers", async () => {
  let writtenBody: Record<string, unknown> | null = null;
  const handler = loadHandler(
    {
      IPQS_API_KEY: "ipqs-secret-key",
      SUPABASE_URL: "https://proj.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "svc-key",
    },
    async (url: string, init?: RequestInit) => {
      if (url.includes("/rest/v1/phone_reputation_cache")) {
        if (init?.method === "POST") {
          writtenBody = JSON.parse(String(init.body));
          return new Response(null, { status: 201 });
        }
        return Response.json([]);
      }
      return Response.json({
        success: true,
        valid: true,
        fraud_score: 0,
        spammer: false,
        recent_abuse: false,
        risky: false,
        VOIP: false,
        carrier: "BELGACOM",
      });
    },
  );
  const before = Date.now();
  const response = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      body: JSON.stringify({ phone: "+3225520011" }),
    }),
  );
  const result = await response.json();
  assert.equal(result.provider, "ipqs");
  assert.equal(result.carrier, "BELGACOM");
  assert.ok(writtenBody);
  const expectedHash = sha256Hex("+3225520011");
  assert.equal(writtenBody["phone_hash"], expectedHash);
  assert.equal(writtenBody["provider"], "ipqs");
  const expiresMs = Date.parse(String(writtenBody["expires_at"])) - before;
  // Clean number should have ~7d TTL (between 6.9d and 7.1d)
  assert.ok(expiresMs > 6.9 * 86_400_000 && expiresMs < 7.1 * 86_400_000);
});

test("Cache read errors fail open and still return live IPQS result", async () => {
  const handler = loadHandler(
    {
      IPQS_API_KEY: "ipqs-secret-key",
      SUPABASE_URL: "https://proj.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "svc-key",
    },
    async (url: string) => {
      if (url.includes("/rest/v1/phone_reputation_cache")) {
        throw new Error("db unreachable");
      }
      return Response.json({
        success: true,
        valid: true,
        fraud_score: 12,
        spammer: false,
        recent_abuse: false,
        risky: false,
        VOIP: false,
        carrier: "Proximus",
      });
    },
  );
  const response = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      body: JSON.stringify({ phone: "+32470123456" }),
    }),
  );
  const result = await response.json();
  assert.equal(result.provider, "ipqs");
  assert.equal(result.fraudScore, 12);
  assert.equal(result.carrier, "Proximus");
  assert.equal(result.error, null);
});

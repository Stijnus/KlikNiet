import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";

function loadHandler(env: Record<string, string | undefined>, fetchImpl: (url: string) => Promise<Response>) {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(source, {
    exports: {}, Response, AbortController, setTimeout, clearTimeout,
    Deno: {
      serve: (callback: typeof handler) => { handler = callback; },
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
      async (url: string) => { requested = url; return Response.json({ tellows: { score: 7, numComments: 2 } }); },
    );
    const response = await handler(new Request("https://example.invalid", {
      method: "POST", body: JSON.stringify({ phone: "+32470123456" }),
    }));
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
  const response = await handler(new Request("https://example.invalid", {
    method: "POST", body: JSON.stringify({ phone: "+32470123456" }),
  }));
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
  const response = await handler(new Request("https://example.invalid", {
    method: "POST", body: JSON.stringify({ phone: "+32470000000" }),
  }));
  const result = await response.json();
  assert.equal(result.provider, "ipqs");
  assert.equal(result.fraudScore, null);
  assert.equal(result.error, null);
});

test("IPQS maps upstream failure to tellows_unavailable", async () => {
  const handler = loadHandler(
    { IPQS_API_KEY: "ipqs-secret-key" },
    async () => Response.json({ success: false, message: "quota exceeded" }),
  );
  const response = await handler(new Request("https://example.invalid", {
    method: "POST", body: JSON.stringify({ phone: "+32470123456" }),
  }));
  const result = await response.json();
  assert.equal(result.error, "tellows_unavailable");
});

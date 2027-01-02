import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";

const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadHandler(
  fetcher: typeof fetch,
  env: Record<string, string | undefined> = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-test",
  },
  allowRateLimit = true,
) {
  let handler!: (request: Request) => Promise<Response>;
  runInNewContext(source, {
    exports: {},
    Response,
    URL,
    TextEncoder,
    Date,
    Number,
    Set,
    Array,
    JSON,
    Deno: {
      env: { get: (key: string) => env[key] },
      serve: (callback: typeof handler) => {
        handler = callback;
      },
    },
    require: () => ({
      ...hardening,
      log: () => {},
      checkClientRateLimit: () => ({ allowed: allowRateLimit, retryAfterSec: allowRateLimit ? 0 : 60 }),
    }),
    fetch: fetcher,
  });
  return handler;
}

const validPayload = {
  scan_kind: "link",
  risk_level: "high_risk",
  headline: "Hoog risico: vermoedelijk phishing",
  summary: "Klik niet op deze link.",
  reasons: [{ id: "brand-impersonation", label: "Merkimitatie", detail: "KBC lookalike", severity: "high_risk" }],
  input_raw: "https://kbconline.com",
};

function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://example.invalid/functions/v1/submit-report", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("submit-report validates payload, checks DB flood guard, and inserts valid report", async () => {
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const handler = loadHandler(async (url, init) => {
    const urlStr = String(url);
    const method = init?.method ?? "GET";
    calls.push({ url: urlStr, method, body: typeof init?.body === "string" ? init.body : undefined });
    if (method === "GET") {
      return new Response("[]", { status: 200, headers: { "Content-Range": "0-0/12" } });
    }
    return new Response(null, { status: 201 });
  });

  const res = await handler(makeRequest(validPayload));
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /\/rest\/v1\/reports\?select=id&created_at=gte\./);
  assert.equal(calls[1].method, "POST");
  assert.deepEqual(JSON.parse(calls[1].body ?? "{}"), validPayload);
});

test("submit-report rejects invalid payloads, oversized bodies, and non-POST methods", async () => {
  const handler = loadHandler(async () => new Response(null, { status: 201 }));

  const getRes = await handler(new Request("https://example.invalid/functions/v1/submit-report", { method: "GET" }));
  assert.equal(getRes.status, 405);

  const tooBig = await handler(makeRequest({ ...validPayload, input_raw: "a".repeat(33_000) }));
  assert.equal(tooBig.status, 413);

  const inputTooLong = await handler(makeRequest({ ...validPayload, input_raw: "a".repeat(10_001) }));
  assert.equal(inputTooLong.status, 400);
  assert.equal((await inputTooLong.json()).error, "payload_too_large");

  const badKind = await handler(makeRequest({ ...validPayload, scan_kind: "unknown" }));
  assert.equal(badKind.status, 400);

  const badReason = await handler(makeRequest({ ...validPayload, reasons: [{ id: "", label: "x", detail: "y", severity: "low" }] }));
  assert.equal(badReason.status, 400);
});

test("submit-report enforces per-client rate limit and DB flood guard", async () => {
  const rateLimitedHandler = loadHandler(async () => new Response(null, { status: 201 }), undefined, false);
  const rateRes = await rateLimitedHandler(makeRequest(validPayload));
  assert.equal(rateRes.status, 429);

  const floodHandler = loadHandler(async () =>
    new Response("[]", { status: 200, headers: { "Content-Range": "0-0/300" } }),
  );
  const floodRes = await floodHandler(makeRequest(validPayload));
  assert.equal(floodRes.status, 429);
});

test("submit-report returns 503 when credentials are missing or database insert fails", async () => {
  const missingEnvHandler = loadHandler(async () => new Response(null, { status: 201 }), {});
  assert.equal((await missingEnvHandler(makeRequest(validPayload))).status, 503);

  const dbErrorHandler = loadHandler(async (_url, init) => {
    if ((init?.method ?? "GET") === "GET") {
      return new Response("[]", { status: 200, headers: { "Content-Range": "0-0/0" } });
    }
    return new Response("boom", { status: 500 });
  });
  assert.equal((await dbErrorHandler(makeRequest(validPayload))).status, 503);
});

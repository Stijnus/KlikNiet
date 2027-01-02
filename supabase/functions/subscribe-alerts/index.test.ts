import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";
import * as alertNotifications from "../_shared/alert-notifications";

const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

const TOKEN = "ExponentPushToken[abcDEF1234567890_-xyz]";
const SUPABASE_URL = "https://example.supabase.co";
const SERVICE_KEY = "service-role-test";

type Call = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
};

function loadHandler(
  fetcher: typeof fetch,
  env: Record<string, string | undefined> = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  },
  allowRateLimit = true,
) {
  let handler!: (request: Request) => Promise<Response>;
  const logs: Array<{ level: string; message: string; data?: Record<string, unknown> }> = [];
  runInNewContext(source, {
    exports: {},
    Response,
    URL,
    TextEncoder,
    Date,
    Number,
    JSON,
    Set,
    Array,
    encodeURIComponent,
    Deno: {
      env: { get: (key: string) => env[key] },
      serve: (callback: typeof handler) => {
        handler = callback;
      },
    },
    require: (id: string) => {
      if (id.includes("alert-notifications")) return alertNotifications;
      return {
        ...hardening,
        log: (level: string, message: string, data?: Record<string, unknown>) => {
          logs.push({ level, message, data });
        },
        checkClientRateLimit: () => ({
          allowed: allowRateLimit,
          retryAfterSec: allowRateLimit ? 0 : 60,
        }),
      };
    },
    fetch: fetcher,
  });
  return { handler, logs };
}

function makeFetcher(status = 201) {
  const calls: Call[] = [];
  const fetcher = (async (input: unknown, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: init?.headers ?? {},
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(null, { status });
  }) as unknown as typeof fetch;
  return { fetcher, calls };
}

function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://example.invalid/functions/v1/subscribe-alerts", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const validSubscribe = {
  action: "subscribe",
  token: TOKEN,
  platform: "ios",
  locale: "nl",
  preferences: {
    enabled: true,
    regions: ["BE", "NL"],
    topics: ["phishing", "banking"],
    importance: "important",
    keywords: ["KBC", "Card Stop"],
  },
};

test("subscribe-alerts validates and upserts subscriptions with service-role headers", async () => {
  const { fetcher, calls } = makeFetcher(201);
  const { handler } = loadHandler(fetcher);
  const res = await handler(makeRequest({ ...validSubscribe, token: ` ${TOKEN} ` }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${SUPABASE_URL}/rest/v1/push_tokens?on_conflict=token`);
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].headers.apikey, SERVICE_KEY);
  assert.equal(calls[0].headers.Authorization, `Bearer ${SERVICE_KEY}`);
  assert.equal(calls[0].headers["Content-Type"], "application/json");
  assert.match(calls[0].headers.Prefer, /resolution=merge-duplicates/);
  const row = JSON.parse(calls[0].body ?? "{}");
  assert.equal(row.token, TOKEN);
  assert.equal(row.platform, "ios");
  assert.equal(row.locale, "nl");
  assert.equal(row.enabled, true);
  assert.deepEqual(row.preferences, validSubscribe.preferences);
  assert.equal(Number.isNaN(Date.parse(row.updated_at)), false);

  const disabledRes = await handler(
    makeRequest({ ...validSubscribe, preferences: { ...validSubscribe.preferences, enabled: false } }),
  );
  assert.equal(disabledRes.status, 200);
  assert.equal(calls.length, 2);
  const disabledRow = JSON.parse(calls[1].body ?? "{}");
  assert.equal(disabledRow.enabled, false);
  assert.equal(disabledRow.preferences.enabled, false);

  // Tokens must not be written to logs.
  assert.doesNotMatch(JSON.stringify(calls), /console/);
});

test("subscribe-alerts unsubscribe deletes the matching push token", async () => {
  const { fetcher, calls } = makeFetcher(204);
  const { handler } = loadHandler(fetcher);
  const res = await handler(makeRequest({ action: "unsubscribe", token: TOKEN }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "DELETE");
  assert.equal(
    calls[0].url,
    `${SUPABASE_URL}/rest/v1/push_tokens?token=eq.${encodeURIComponent(TOKEN)}`,
  );
  assert.equal(calls[0].headers.apikey, SERVICE_KEY);
  assert.equal(calls[0].headers.Authorization, `Bearer ${SERVICE_KEY}`);
});

test("subscribe-alerts rejects malformed, invalid, and oversized requests", async () => {
  const { fetcher, calls } = makeFetcher(201);
  const { handler } = loadHandler(fetcher);

  const optionsRes = await handler(new Request("https://example.invalid/functions/v1/subscribe-alerts", { method: "OPTIONS" }));
  assert.equal(optionsRes.status, 200);
  assert.equal(optionsRes.headers.get("Access-Control-Allow-Origin"), "*");
  assert.match(optionsRes.headers.get("Access-Control-Allow-Methods") ?? "", /POST/);

  const getRes = await handler(new Request("https://example.invalid/functions/v1/subscribe-alerts", { method: "GET" }));
  assert.equal(getRes.status, 405);

  const badJson = await handler(makeRequest("{"));
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error, "invalid_input");

  const invalidPayloads: unknown[] = [
    null,
    { ...validSubscribe, action: "update" },
    { ...validSubscribe, token: "not-a-token" },
    { ...validSubscribe, token: 123 },
    { action: "unsubscribe" },
    { ...validSubscribe, platform: "web" },
    { ...validSubscribe, locale: "es" },
    { ...validSubscribe, preferences: { ...validSubscribe.preferences, enabled: "yes" } },
    { ...validSubscribe, preferences: { ...validSubscribe.preferences, regions: ["DE"] } },
    { ...validSubscribe, preferences: { ...validSubscribe.preferences, topics: ["spam"] } },
    { ...validSubscribe, preferences: { ...validSubscribe.preferences, importance: "medium" } },
    { ...validSubscribe, preferences: { ...validSubscribe.preferences, keywords: "kbc" } },
    { ...validSubscribe, preferences: { ...validSubscribe.preferences, keywords: Array.from({ length: 301 }, (_, i) => `kw${i}`) } },
    { ...validSubscribe, preferences: { ...validSubscribe.preferences, keywords: ["x".repeat(81)] } },
  ];
  for (const payload of invalidPayloads) {
    const res = await handler(makeRequest(payload));
    assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(payload)}`);
    const body = await res.json();
    assert.ok(body.error === "invalid_input" || body.error === "payload_too_large");
  }

  const oversized = await handler(makeRequest({ ...validSubscribe, pad: "a".repeat(17_000) }));
  assert.equal(oversized.status, 413);
  assert.equal((await oversized.json()).error, "payload_too_large");

  const declaredTooLarge = await handler(
    makeRequest(validSubscribe, { "Content-Length": "20000" }),
  );
  assert.equal(declaredTooLarge.status, 413);

  assert.equal(calls.length, 0);
});

test("subscribe-alerts enforces rate limits and handles missing credentials or DB errors", async () => {
  const { fetcher, calls } = makeFetcher(201);
  const limited = loadHandler(fetcher, undefined, false);
  const limitedRes = await limited.handler(makeRequest(validSubscribe));
  assert.equal(limitedRes.status, 429);
  assert.equal(calls.length, 0);

  const missingEnv = loadHandler(fetcher, {});
  const missingRes = await missingEnv.handler(makeRequest(validSubscribe));
  assert.equal(missingRes.status, 503);
  assert.equal((await missingRes.json()).error, "subscription_unavailable");

  const dbError = makeFetcher(500);
  const errorHandler = loadHandler(dbError.fetcher).handler;
  assert.equal((await errorHandler(makeRequest(validSubscribe))).status, 503);
  assert.equal((await errorHandler(makeRequest({ action: "unsubscribe", token: TOKEN }))).status, 503);

  const throwing = (async () => {
    throw new Error("network down");
  }) as unknown as typeof fetch;
  const throwingHandler = loadHandler(throwing).handler;
  assert.equal((await throwingHandler(makeRequest(validSubscribe))).status, 503);
});

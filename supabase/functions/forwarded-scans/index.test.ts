import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";
import * as emailParser from "../_shared/email-parser";

function createHandler(env: Record<string, string | undefined>, onFetch: (url: string, init?: RequestInit) => Response) {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(source, {
    exports: {},
    Response,
    console,
    crypto: globalThis.crypto,
    TextEncoder,
    Uint8Array,
    Deno: {
      serve: (cb: typeof handler) => { handler = cb; },
      env: { get: (k: string) => env[k] },
    },
    require: (name: string) => (name.includes("email-parser") ? emailParser : { ...hardening, log: () => {} }),
    fetch: async (url: string, init?: RequestInit) => onFetch(url, init),
  });
  return handler;
}

test("forwarded-scans rejects short or invalid tokens", async () => {
  const handler = createHandler({}, () => new Response("[]"));
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: "too-short" }),
  }));
  assert.equal(res.status, 400);
});

test("forwarded-scans hashes token, returns scans, and deletes when action=consume", async () => {
  const calls: Array<{ url: string; method: string }> = [];
  const sampleResult = { kind: "email-header", risk: "high_risk", headline: "Test" };
  const handler = createHandler(
    { SUPABASE_URL: "https://proj.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "svc" },
    (url, init) => {
      calls.push({ url, method: init?.method ?? "GET" });
      if ((init?.method ?? "GET") === "GET") {
        return new Response(JSON.stringify([{ id: "row-1", channel: "email", risk: "high_risk", result: sampleResult, created_at: "2026-12-31T10:00:00Z" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(null, { status: 204 });
    },
  );
  const token = "Abcdef1234567890xyz";
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, action: "consume" }),
  }));
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.deepEqual(json.scans, [sampleResult]);
  assert.ok(!calls[0].url.includes(token), "plaintext token must never be queried");
  assert.equal(calls[1].method, "DELETE");
  assert.ok(calls[1].url.includes("row-1"));
});

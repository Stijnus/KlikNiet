import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";

const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadHandler(fetcher: typeof fetch, env: Record<string, string> = { VIRUSTOTAL_API_KEY: "test-key" }) {
  let handler!: (request: Request) => Promise<Response>;
  runInNewContext(source, {
    exports: {},
    Response,
    URL,
    TextEncoder,
    btoa,
    AbortController,
    Error,
    setTimeout,
    clearTimeout,
    Deno: {
      serve: (callback: typeof handler) => { handler = callback; },
      env: { get: (key: string) => env[key] },
    },
    require: () => ({ ...hardening, log: () => {} }),
    fetch: fetcher,
  });
  return handler;
}

test("virus-total encodes Unicode URLs safely without throwing", async () => {
  let fetchedUrl = "";
  const handler = loadHandler(async (input) => {
    fetchedUrl = String(input);
    return Response.json({
      data: { attributes: { last_analysis_stats: { malicious: 0, suspicious: 0, harmless: 10, undetected: 5 } } },
    });
  });

  const unicodeUrl = "https://example.com/café?naam=één";
  const res = await handler(new Request("https://example.invalid/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": "192.0.2.10" },
    body: JSON.stringify({ url: unicodeUrl }),
  }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.error, null);
  assert.equal(body.totalVendors, 15);
  const expectedId = Buffer.from(unicodeUrl, "utf8").toString("base64url");
  assert.equal(fetchedUrl, `https://www.virustotal.com/api/v3/urls/${expectedId}`);
});

test("virus-total enforces per-IP rate limiting without blocking other IPs", async () => {
  const handler = loadHandler(async () => new Response(null, { status: 404 }));
  const makeReq = (ip: string) => new Request("https://example.invalid/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": ip },
    body: JSON.stringify({ url: "https://example.com" }),
  });

  for (let i = 0; i < 10; i++) {
    const res = await handler(makeReq("198.51.100.1"));
    assert.equal(res.status, 200);
  }
  const limited = await handler(makeReq("198.51.100.1"));
  assert.equal(limited.status, 429);

  const otherIp = await handler(makeReq("198.51.100.2"));
  assert.equal(otherIp.status, 200);
});

test("virus-total OPTIONS preflight allows supabase-js x-client-info header", async () => {
  const handler = loadHandler(async () => new Response(null, { status: 404 }));
  const res = await handler(new Request("https://example.invalid/", { method: "OPTIONS" }));
  assert.ok(res.headers.get("Access-Control-Allow-Headers")?.includes("x-client-info"));
});

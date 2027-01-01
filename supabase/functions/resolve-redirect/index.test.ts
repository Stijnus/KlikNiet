import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";

const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadModule(fetcher: typeof fetch, resolveDns?: (query: string, recordType: string) => Promise<string[]>) {
  const exports: Record<string, any> = {};
  let handler!: (request: Request) => Promise<Response>;
  runInNewContext(source, {
    exports,
    Response,
    URL,
    AbortController,
    Error,
    setTimeout,
    clearTimeout,
    Deno: {
      serve: (callback: typeof handler) => { handler = callback; },
      ...(resolveDns ? { resolveDns } : {}),
    },
    require: () => ({ ...hardening, log: () => {} }),
    fetch: fetcher,
  });
  return {
    handler,
    isBlockedTarget: exports.isBlockedTarget as (url: string) => boolean,
    isBlockedIp: exports.isBlockedIp as (ip: string) => boolean,
  };
}

test("resolve-redirect SSRF guard blocks loopback, private, CGNAT, metadata, and IPv6 targets", () => {
  const { isBlockedTarget, isBlockedIp } = loadModule(async () => new Response());
  for (const blocked of [
    "http://localhost/admin",
    "http://127.0.0.1:8080/",
    "http://10.0.0.1/",
    "http://100.64.0.1/",
    "http://172.16.0.5/",
    "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/",
    "http://internal.service.local/",
    "file:///etc/passwd",
  ]) {
    assert.equal(isBlockedTarget(blocked), true, `${blocked} must be blocked`);
  }
  assert.equal(isBlockedIp("::ffff:127.0.0.1"), true);
  assert.equal(isBlockedIp("::ffff:7f00:1"), true);
  assert.equal(isBlockedIp("0:0:0:0:0:0:0:1"), true);
  assert.equal(isBlockedIp("0:0:0:0:0:ffff:a9fe:a9fe"), true);
  assert.equal(isBlockedIp("64:ff9b::127.0.0.1"), true);
  assert.equal(isBlockedIp("fc::1"), false);
  assert.equal(isBlockedIp("100.127.255.254"), true);
  assert.equal(isBlockedIp("100.63.255.254"), false);
  assert.equal(isBlockedTarget("https://bit.ly/abc123"), false);
  assert.equal(isBlockedTarget("https://example.com/landing"), false);
});

test("resolve-redirect blocks domains whose DNS resolves to private/loopback IPs", async () => {
  const { handler } = loadModule(
    async () => { throw new Error("fetch must not be called"); },
    async (host, type) => (host === "127.0.0.1.nip.io" && type === "A" ? ["127.0.0.1"] : []),
  );
  const res = await handler(new Request("https://example.invalid/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": "203.0.113.9" },
    body: JSON.stringify({ url: "http://127.0.0.1.nip.io/admin" }),
  }));
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "blocked_target", detail: null });
});

test("resolve-redirect follows safe redirect chains and blocks redirects to private IPs", async () => {
  const { handler } = loadModule(async (input) => {
    const url = String(input);
    if (url === "https://bit.ly/safe") {
      return new Response(null, { status: 301, headers: { location: "https://example.com/final" } });
    }
    if (url === "https://bit.ly/ssrf") {
      return new Response(null, { status: 302, headers: { location: "http://127.0.0.1/secret" } });
    }
    return new Response(null, { status: 200 });
  });

  const okRes = await handler(new Request("https://example.invalid/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": "203.0.113.1" },
    body: JSON.stringify({ url: "https://bit.ly/safe" }),
  }));
  assert.deepEqual(await okRes.json(), { finalUrl: "https://example.com/final", hops: 1, error: null });

  const ssrfRes = await handler(new Request("https://example.invalid/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": "203.0.113.2" },
    body: JSON.stringify({ url: "https://bit.ly/ssrf" }),
  }));
  assert.deepEqual(await ssrfRes.json(), { finalUrl: null, hops: 1, error: "blocked_redirect_target" });
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";
import * as emailParser from "../_shared/email-parser";

test("email headers retain authentication results without sending relay IPs externally", async () => {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(source, {
    exports: {}, Response, console,
    Deno: { serve: (callback: typeof handler) => { handler = callback; } },
    require: (name: string) => (name.includes("email-parser") ? emailParser : { ...hardening, log: () => {} }),
    fetch: () => { throw new Error("Email header parsing must not call geolocation providers"); },
  });
  const result = await handler(new Request("https://example.invalid", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ headers: "From: sender@example.com\nAuthentication-Results: mx.example.com; spf=pass; dkim=pass; dmarc=pass\nReceived: from mail.example.com (8.8.8.8)" }),
  }));
  const body = await result.json();
  assert.equal(body.spf, "pass");
  assert.equal(body.dmarc, "pass");
  assert.deepEqual(body.receivedCountries, []);
  assert.equal(result.headers.get("Access-Control-Allow-Origin"), "*");
});

test("email headers extract earliest public relay IP while skipping private hops and making zero outbound calls", async () => {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(source, {
    exports: {}, Response, console,
    Deno: { serve: (callback: typeof handler) => { handler = callback; } },
    require: (name: string) => (name.includes("email-parser") ? emailParser : { ...hardening, log: () => {} }),
    fetch: () => { throw new Error("Email header parsing must not call external providers"); },
  });
  const headers = [
    "From: sender@example.com",
    "Authentication-Results: mx.example.com; spf=pass; dkim=pass; dmarc=pass",
    "Received: from internal.local ([127.0.0.1]) by edge.example.com",
    "Received: from corp.internal (10.12.34.56) by relay.example.com",
    "Received: from edge.corp (192.168.1.25) by corp.internal",
    "Received: from origin.bad ([185.220.101.5]) by edge.corp",
  ].join("\n");
  const result = await handler(new Request("https://example.invalid", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ headers }),
  }));
  const body = await result.json();
  assert.deepEqual(body.receivedIps, ["185.220.101.5"]);
  assert.deepEqual(body.receivedCountries, []);
});

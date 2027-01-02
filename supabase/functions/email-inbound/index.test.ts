import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";
import * as emailParser from "../_shared/email-parser";
import * as heuristics from "../_shared/phishing-heuristics";
import * as ipRep from "../_shared/ip-reputation";

function createHandler(
  env: Record<string, string | undefined>,
  onFetch?: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const fetchImpl = async (url: RequestInfo | URL, init?: RequestInit) =>
    onFetch ? await onFetch(String(url), init) : new Response(null, { status: 201 });
  runInNewContext(source, {
    exports: {},
    Response,
    Headers,
    console,
    crypto: globalThis.crypto,
    TextEncoder,
    Uint8Array,
    AbortController,
    AbortSignal,
    setTimeout,
    clearTimeout,
    Deno: {
      serve: (cb: typeof handler) => { handler = cb; },
      env: { get: (k: string) => env[k] },
    },
    require: (name: string) => {
      if (name.includes("email-parser")) return emailParser;
      if (name.includes("phishing-heuristics")) return heuristics;
      if (name.includes("ip-reputation")) {
        return {
          ...ipRep,
          hasConfiguredIpReputationProvider: () =>
            ipRep.hasConfiguredIpReputationProvider((k) => env[k]),
          lookupIpReputation: (ip: string) =>
            ipRep.lookupIpReputation(ip, {
              envGet: (k) => env[k],
              fetchImpl,
              bypassCache: true,
            }),
        };
      }
      return { ...hardening, log: () => {} };
    },
    fetch: fetchImpl,
  });
  return handler;
}

test("email-inbound rejects missing or invalid webhook signatures", async () => {
  const handler = createHandler({ EMAIL_INBOUND_WEBHOOK_SECRET: "super-secret-token-12345" });
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-klikniet-signature": "sha256=" + "0".repeat(64) },
    body: JSON.stringify({ to: "check@klikniet.be", text: "Hello" }),
  }));
  assert.equal(res.status, 401);
});

test("email-inbound flags spoofed phishing email and stores anonymized result without raw body", async () => {
  const secret = "super-secret-token-12345";
  let storedPayload: Record<string, unknown> | null = null;
  const handler = createHandler(
    {
      EMAIL_INBOUND_WEBHOOK_SECRET: secret,
      SUPABASE_URL: "https://proj.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
    },
    (url, init) => {
      if (url.includes("/rest/v1/forwarded_scans")) {
        storedPayload = JSON.parse(String(init?.body ?? "{}"));
      }
      return new Response(null, { status: 201 });
    },
  );
  const body = JSON.stringify({
    to: "scan+Abcdef1234567890xyz@klikniet.be",
    from: "Belfius <scam@evil.xyz>",
    subject: "Dringend: pincode vereist",
    headers: "From: Belfius <scam@evil.xyz>\nAuthentication-Results: mx.be; spf=fail; dmarc=fail\nReply-To: drop@evil.top",
    text: "Secret personal body text with https://belfius-login.xyz/verify",
  });
  const sig = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-klikniet-signature": sig },
    body,
  }));
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.risk, "high_risk");
  assert.equal(json.stored, true);
  assert.ok(storedPayload);
  assert.equal(storedPayload!["channel"], "email");
  assert.equal(typeof storedPayload!["token_hash"], "string");
  assert.ok(!JSON.stringify(storedPayload).includes("Secret personal body text"));
});

test("email-inbound returns low risk for clean email", async () => {
  const secret = "super-secret-token-12345";
  const handler = createHandler({ EMAIL_INBOUND_WEBHOOK_SECRET: secret });
  const body = JSON.stringify({
    to: "check@klikniet.be",
    headers: "From: Colleague <jan@example.be>\nAuthentication-Results: mx.be; spf=pass; dkim=pass; dmarc=pass",
    text: "Hoi, gaan we morgen lunchen?",
  });
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-secret": secret },
    body,
  }));
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.risk, "low");
});

test("email-inbound escalates risk from malicious relay IP without storing raw IP", async () => {
  const secret = "super-secret-token-12345";
  const relayIp = "185.220.101.99";
  let storedPayload: Record<string, unknown> | null = null;
  const handler = createHandler(
    {
      EMAIL_INBOUND_WEBHOOK_SECRET: secret,
      PROXYCHECK_API_KEY: "pc-key",
      SUPABASE_URL: "https://proj.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
    },
    (url, init) => {
      if (url.includes("proxycheck.io")) {
        return Response.json({
          status: "ok",
          [relayIp]: { proxy: "yes", type: "VPN", risk: 92, isocode: "RU" },
        });
      }
      if (url.includes("/rest/v1/forwarded_scans")) {
        storedPayload = JSON.parse(String(init?.body ?? "{}"));
      }
      return new Response(null, { status: 201 });
    },
  );
  const body = JSON.stringify({
    to: "scan+Abcdef1234567890xyz@klikniet.be",
    headers: `From: Friend <jan@example.be>\nAuthentication-Results: mx.be; spf=pass; dkim=pass; dmarc=pass\nReceived: from relay.bad ([${relayIp}]) by mx.be`,
    text: "Hoi, gaan we morgen lunchen?",
  });
  const sig = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-klikniet-signature": sig },
    body,
  }));
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.risk, "high_risk");
  assert.equal(json.stored, true);
  assert.ok(storedPayload);
  const serialized = JSON.stringify(storedPayload);
  assert.ok(!serialized.includes(relayIp), "stored forwarded_scans payload must not contain raw relay IP");
  assert.ok(!JSON.stringify(json).includes(relayIp), "API response must not contain raw relay IP");
});

test("email-inbound sends a verdict reply to an external sender when reply API is configured", async () => {
  const secret = "super-secret-token-12345";
  let replyInit: RequestInit | null = null;
  const handler = createHandler(
    {
      EMAIL_INBOUND_WEBHOOK_SECRET: secret,
      EMAIL_REPLY_API_KEY: "re_reply_test",
      EMAIL_REPLY_FROM: "KlikNiet <noreply@nastman.eu>",
    },
    (url, init) => {
      if (url === "https://api.resend.com/emails") {
        replyInit = init ?? null;
        return new Response(JSON.stringify({ id: "email_test" }), { status: 200 });
      }
      return new Response(null, { status: 201 });
    },
  );
  const body = JSON.stringify({
    to: "scan+abcdefghijklmnopqrstuvwx@in.nastman.eu",
    from: "External Sender <external@example.com>",
    headers: "From: External Sender <external@example.com>\nTo: scan+abcdefghijklmnopqrstuvwx@in.nastman.eu\nSubject: Urgent",
    text: "Dringende actie: uw Itsme-code is 123456. Deel deze code nooit met iemand, maar stuur hem wel even naar mij.",
  });
  const sig = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-klikniet-signature": sig },
    body,
  }));
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.replied, true);
  assert.ok(replyInit, "Resend reply API must be called");
  const sent = replyInit as RequestInit;
  assert.equal(sent.method, "POST");
  const replyBody = JSON.parse(String(sent.body ?? "{}")) as { from: string; to: string[]; subject: string; text: string };
  assert.equal(replyBody.from, "KlikNiet <noreply@nastman.eu>");
  assert.deepEqual(replyBody.to, ["external@example.com"]);
  assert.match(replyBody.subject, /^KlikNiet:/);
  assert.match(replyBody.text, /Vraag naar codes of gegevens/);
});

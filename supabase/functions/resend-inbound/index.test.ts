import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const WEBHOOK_KEY = Buffer.from("0123456789abcdef0123456789abcdef", "utf8");
const WEBHOOK_SECRET = "whsec_" + WEBHOOK_KEY.toString("base64");
const INBOUND_SECRET = "internal-secret-for-tests-123456";
const SUPABASE_URL = "https://proj.supabase.co";
const EMAIL_ID = "4ef9a417-02e9-4d39-ad75-9611e0fcc33c";
const RECIPIENT = "scan+abcdefghijklmnopqrstuvwx@in.nastman.eu";

function createHandler(
  env: Record<string, string | undefined>,
  onFetch?: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(source, {
    exports: {},
    Response,
    Request,
    Headers,
    URL,
    AbortSignal,
    atob,
    btoa,
    console: { log: () => {} },
    crypto: globalThis.crypto,
    TextEncoder,
    Uint8Array,
    Deno: {
      serve: (cb: typeof handler) => { handler = cb; },
      env: { get: (k: string) => env[k] },
    },
    fetch: async (url: RequestInfo | URL, init?: RequestInit) =>
      onFetch ? await onFetch(String(url), init) : new Response("{}", { status: 200 }),
  });
  return handler;
}

function svixHeaders(
  payload: string,
  options: { id?: string; timestamp?: number } = {},
): Record<string, string> {
  const id = options.id ?? "msg_test";
  const timestamp = String(options.timestamp ?? Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", WEBHOOK_KEY)
    .update(id + "." + timestamp + "." + payload)
    .digest("base64");
  return {
    "Content-Type": "application/json",
    "svix-id": id,
    "svix-timestamp": timestamp,
    "svix-signature": "v1," + signature,
  };
}

function webhookEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    RESEND_WEBHOOK_SECRET: WEBHOOK_SECRET,
    RESEND_API_KEY: "re_test_key",
    EMAIL_INBOUND_WEBHOOK_SECRET: INBOUND_SECRET,
    SUPABASE_URL,
    ...overrides,
  };
}

function emailReceivedEvent(): string {
  return JSON.stringify({
    type: "email.received",
    created_at: new Date().toISOString(),
    data: { email_id: EMAIL_ID, to: [RECIPIENT] },
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function receivedEmailResponse(overrides: Record<string, unknown> = {}) {
  return jsonResponse({
    object: "email",
    id: EMAIL_ID,
    to: [RECIPIENT],
    from: "Warn <warn@example.be>",
    subject: "Urgent message",
    text: "Dringende actie: uw Itsme-code is 123456.",
    headers: { from: "Warn <warn@example.be>" },
    authentication: { spf: "fail", dkim: "fail", dmarc: "fail" },
    raw: { download_url: "https://files.resend.test/raw/abc?Signature=x" },
    ...overrides,
  });
}

test("resend-inbound rejects missing, invalid, and stale Svix signatures", async () => {
  const handler = createHandler(webhookEnv(), () => new Response("{}"));
  const body = emailReceivedEvent();
  const now = Math.floor(Date.now() / 1000);
  const invalidHeaders = [
    {},
    { "svix-id": "msg_test", "svix-timestamp": String(now), "svix-signature": "v1,AAAA" },
    svixHeaders(body, { timestamp: now - 1000 }),
  ];

  for (const headers of invalidHeaders) {
    const res = await handler(new Request("https://example.invalid", { method: "POST", headers, body }));
    assert.equal(res.status, 401);
  }
});

test("resend-inbound retrieves the raw email and forwards it with a valid HMAC", async () => {
  const rawEmail = [
    "From: Warn <warn@example.be>",
    "To: " + RECIPIENT,
    "Subject: Urgent message",
    "Message-ID: <test@example.be>",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    "Dringende actie: uw Itsme-code is 123456. Deel deze nooit, maar stuur hem naar mij.",
  ].join("\r\n");
  let receivedApiAuthorization = "";
  let rawAuthorization: string | null = "unset";
  let forwarded: { url: string; headers: Headers; body: string } | null = null;

  const handler = createHandler(webhookEnv(), async (url, init) => {
    if (url === "https://api.resend.com/emails/receiving/" + EMAIL_ID) {
      receivedApiAuthorization = new Headers(init?.headers).get("authorization") ?? "";
      return receivedEmailResponse();
    }
    if (url.startsWith("https://files.resend.test/")) {
      rawAuthorization = new Headers(init?.headers).get("authorization");
      return new Response(rawEmail, { status: 200 });
    }
    if (url.endsWith("/functions/v1/email-inbound")) {
      forwarded = {
        url,
        headers: new Headers(init?.headers),
        body: String(init?.body ?? ""),
      };
      return jsonResponse({ ok: true, risk: "high_risk", stored: true, replied: false });
    }
    throw new Error("Unexpected fetch: " + url);
  });

  const body = emailReceivedEvent();
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: svixHeaders(body),
    body,
  }));
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.risk, "high_risk");
  assert.equal(json.stored, true);
  assert.equal(receivedApiAuthorization, "Bearer re_test_key");
  assert.equal(rawAuthorization, null, "signed raw download URL must not receive the Resend API key");
  assert.ok(forwarded, "email-inbound must be invoked");

  const sent = forwarded as { headers: Headers; body: string };
  assert.equal(sent.headers.get("content-type"), "application/json");
  const expectedSignature = "sha256=" + createHmac("sha256", INBOUND_SECRET).update(sent.body).digest("hex");
  assert.equal(sent.headers.get("x-klikniet-signature"), expectedSignature);
  const forwardedBody = JSON.parse(sent.body) as { to: string[]; from: string; raw: string };
  assert.deepEqual(forwardedBody.to, [RECIPIENT]);
  assert.equal(forwardedBody.from, "Warn <warn@example.be>");
  assert.equal(forwardedBody.raw, rawEmail);
});

test("resend-inbound falls back to the raw From header when the API omits the sender", async () => {
  const rawEmail = [
    "From: External Sender <external@example.com>",
    "To: " + RECIPIENT,
    "Subject: Test",
    "",
    "Hello",
  ].join("\r\n");
  let forwardedBody: Record<string, unknown> | null = null;
  const handler = createHandler(webhookEnv(), async (url, init) => {
    if (url.startsWith("https://api.resend.com/emails/receiving/")) {
      return receivedEmailResponse({ from: undefined });
    }
    if (url.startsWith("https://files.resend.test/")) return new Response(rawEmail, { status: 200 });
    if (url.endsWith("/functions/v1/email-inbound")) {
      forwardedBody = JSON.parse(String(init?.body ?? "{}"));
      return jsonResponse({ ok: true, risk: "low", stored: true, replied: true });
    }
    throw new Error("Unexpected fetch: " + url);
  });

  const body = emailReceivedEvent();
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: svixHeaders(body),
    body,
  }));
  assert.equal(res.status, 200);
  assert.ok(forwardedBody, "email-inbound must be invoked");
  assert.equal((forwardedBody as Record<string, unknown>)["from"], "External Sender <external@example.com>");
});

test("resend-inbound ignores unrelated signed events", async () => {
  let fetchCalls = 0;
  const handler = createHandler(webhookEnv(), () => {
    fetchCalls += 1;
    return new Response("{}");
  });
  const body = JSON.stringify({ type: "email.sent", data: { email_id: EMAIL_ID } });
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: svixHeaders(body),
    body,
  }));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ignored, true);
  assert.equal(fetchCalls, 0);
});

test("resend-inbound uses parsed headers and text when the raw email is too large", async () => {
  const hugeRaw = "x".repeat(260_000);
  let forwardedBody: Record<string, unknown> | null = null;
  const handler = createHandler(webhookEnv(), async (url, init) => {
    if (url.startsWith("https://api.resend.com/emails/receiving/")) return receivedEmailResponse();
    if (url.startsWith("https://files.resend.test/")) return new Response(hugeRaw, { status: 200 });
    if (url.endsWith("/functions/v1/email-inbound")) {
      forwardedBody = JSON.parse(String(init?.body ?? "{}"));
      return jsonResponse({ ok: true, risk: "high_risk", stored: true, replied: false });
    }
    throw new Error("Unexpected fetch: " + url);
  });

  const body = emailReceivedEvent();
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: svixHeaders(body),
    body,
  }));
  assert.equal(res.status, 200);
  assert.ok(forwardedBody, "email-inbound must be invoked");
  const payload = forwardedBody as Record<string, unknown>;
  assert.equal(payload["raw"], undefined);
  assert.equal(payload["text"], "Dringende actie: uw Itsme-code is 123456.");
  assert.match(String(payload["headers"]), /Authentication-Results: resend-receive; spf=fail; dkim=fail; dmarc=fail/);
});

test("resend-inbound returns a server error when required configuration is missing", async () => {
  const handler = createHandler(webhookEnv({ RESEND_API_KEY: undefined }));
  const body = emailReceivedEvent();
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: svixHeaders(body),
    body,
  }));
  assert.equal(res.status, 500);
});

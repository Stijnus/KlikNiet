import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";
import * as emailParser from "../_shared/email-parser";
import * as heuristics from "../_shared/phishing-heuristics";

function createHandler(env: Record<string, string | undefined>, onFetch?: (url: string, init?: RequestInit) => Response) {
  let handler!: (request: Request) => Promise<Response>;
  const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(source, {
    exports: {},
    Response,
    URL,
    console,
    crypto: globalThis.crypto,
    TextEncoder,
    Uint8Array,
    Deno: {
      serve: (cb: typeof handler) => { handler = cb; },
      env: { get: (k: string) => env[k] },
    },
    require: (name: string) => {
      if (name.includes("email-parser")) return emailParser;
      if (name.includes("phishing-heuristics")) return heuristics;
      return { ...hardening, log: () => {} };
    },
    fetch: async (url: string, init?: RequestInit) => onFetch ? onFetch(url, init) : new Response("{}", { status: 200 }),
  });
  return handler;
}

test("whatsapp-webhook handles Meta GET verification handshake", async () => {
  const handler = createHandler({ WHATSAPP_VERIFY_TOKEN: "klikniet-verify-123" });
  const okRes = await handler(new Request("https://example.invalid?hub.mode=subscribe&hub.verify_token=klikniet-verify-123&hub.challenge=987654"));
  assert.equal(okRes.status, 200);
  assert.equal(await okRes.text(), "987654");

  const badRes = await handler(new Request("https://example.invalid?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=987654"));
  assert.equal(badRes.status, 403);
});

test("whatsapp-webhook rejects invalid X-Hub-Signature-256", async () => {
  const handler = createHandler({ WHATSAPP_APP_SECRET: "meta-app-secret-123456" });
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "x-hub-signature-256": "sha256=" + "a".repeat(64) },
    body: JSON.stringify({ entry: [] }),
  }));
  assert.equal(res.status, 401);
});

test("whatsapp-webhook flags forwarded impersonation scam and replies low risk for benign message", async () => {
  const secret = "meta-app-secret-123456";
  const handler = createHandler({ WHATSAPP_APP_SECRET: secret });
  const body = JSON.stringify({
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  from: "32470111222",
                  type: "text",
                  context: { forwarded: true },
                  text: { body: "Hoi mam, nieuw nummer, kan je dringend 1200 euro overschrijven?" },
                },
                {
                  from: "32470333444",
                  type: "text",
                  text: { body: "Tot morgen om 14u bij het station!" },
                },
              ],
            },
          },
        ],
      },
    ],
  });
  const sig = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  const res = await handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-hub-signature-256": sig },
    body,
  }));
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.processed, 2);
  assert.equal(json.replies[0].risk, "high_risk");
  assert.match(json.replies[0].text, /Card Stop/);
  assert.equal(json.replies[1].risk, "low");
});

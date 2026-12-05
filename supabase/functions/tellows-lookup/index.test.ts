import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";

for (const partner of [undefined, "test", "klikniet-partner"]) {
  test(`Tellows requires production partner credentials: ${partner}`, async () => {
    let handler!: (request: Request) => Promise<Response>;
    let requested = "";
    const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    runInNewContext(source, {
      exports: {}, Response, AbortController, setTimeout, clearTimeout,
      Deno: { serve: (callback: typeof handler) => { handler = callback; },
        env: { get: (name: string) => name === "TELLOWS_PARTNER" ? partner : "key&value" } },
      require: () => ({ ...hardening, log: () => {} }),
      fetch: async (url: string) => { requested = url; return Response.json({ tellows: { score: 7, numComments: 2 } }); },
    });
    const response = await handler(new Request("https://example.invalid", {
      method: "POST", body: JSON.stringify({ phone: "+32470123456" }),
    }));
    const result = await response.json();
    if (partner === "klikniet-partner") {
      assert.equal(new URL(requested).searchParams.get("partner"), partner);
      assert.equal(new URL(requested).searchParams.get("password"), "key&value");
      assert.equal(result.score, 7);
    } else {
      assert.equal(requested, "");
      assert.equal(result.error, "tellows_unavailable");
    }
  });
}

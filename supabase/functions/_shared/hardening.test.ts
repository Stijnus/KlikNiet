import test from "node:test";
import assert from "node:assert/strict";
import { jsonResponse, errorResponse, validateStringField } from "./hardening";

test("browser clients can read success and error responses", async () => {
  for (const response of [jsonResponse({ ok: true }), errorResponse("invalid_input", 400)]) {
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
    assert.ok(await response.json());
  }
});

test("backend validation rejects empty and oversized fields", () => {
  assert.equal(validateStringField({ url: " " }, "url", 10).ok, false);
  assert.equal(validateStringField({ url: "a".repeat(11) }, "url", 10).ok, false);
  assert.deepEqual(validateStringField({ url: " ok " }, "url", 10), { ok: true, value: "ok" });
});

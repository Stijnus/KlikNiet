import test from "node:test";
import assert from "node:assert/strict";
import { fetchWithTimeout } from "./fetch-with-timeout";

test("network deadline aborts stalled requests", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  context.mock.method(globalThis, "fetch", async (_input: unknown, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
    options.signal!.addEventListener("abort", () => reject(new Error("aborted")));
  }));
  const request = fetchWithTimeout("https://example.invalid");
  const rejection = assert.rejects(request, /aborted/);
  context.mock.timers.tick(12_000);
  await rejection;
});

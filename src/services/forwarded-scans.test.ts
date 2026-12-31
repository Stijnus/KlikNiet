import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGeneralForwardAddress,
  buildPersonalForwardAddress,
  fetchForwardedEmailScans,
  generateInboxToken,
  getOrCreateInboxToken,
} from "./forwarded-scans";

test("getOrCreateInboxToken generates, persists, and reuses an anonymous token", async () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: async (k: string) => map.get(k) ?? null,
    setItem: async (k: string, v: string) => { map.set(k, v); },
  };
  const first = await getOrCreateInboxToken(storage);
  assert.match(first, /^[a-zA-Z0-9]{24}$/);
  const second = await getOrCreateInboxToken(storage);
  assert.equal(second, first);
  assert.equal(generateInboxToken(20).length, 20);
});

test("forwarding address builders format personal and general addresses cleanly", () => {
  assert.equal(buildPersonalForwardAddress("abc123token456789", "klikniet.be"), "scan+abc123token456789@klikniet.be");
  assert.equal(buildGeneralForwardAddress("klikniet.be"), "check@klikniet.be");
});

test("fetchForwardedEmailScans degrades gracefully when remote is disabled", async () => {
  const prev = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_USE_REMOTE = "false";
  try {
    const res = await fetchForwardedEmailScans("Abcdef1234567890xyz");
    assert.deepEqual(res.scans, []);
    assert.equal(res.error, "forwarded_scans_offline");
  } finally {
    if (prev === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = prev;
  }
});

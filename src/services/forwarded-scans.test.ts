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

test("generateInboxToken uses rejection sampling for unbiased alphanumeric output", () => {
  const samples = [
    new Uint8Array([248, 249, 250, 255, 0, 25, 26, 51, 52, 61, 62, 247]),
  ];
  let idx = 0;
  const provider = () => samples[idx++] ?? null;
  const token = generateInboxToken(7, provider);
  // Valid bytes: 0 -> 'a', 25 -> 'z', 26 -> 'A', 51 -> 'Z', 52 -> '0', 61 -> '9', 62 -> 'a'
  assert.equal(token, "azAZ09a");
  assert.equal(generateInboxToken(0, provider), "");
  assert.match(generateInboxToken(24, () => null), /^[a-zA-Z0-9]{24}$/);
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

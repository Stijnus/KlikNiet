import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";
import * as ipRep from "../_shared/ip-reputation";

const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadHandler(
  fetcher: typeof fetch,
  env: Record<string, string | undefined> = {},
) {
  let handler!: (request: Request) => Promise<Response>;
  runInNewContext(source, {
    exports: {},
    Response,
    URL,
    AbortController,
    Error,
    setTimeout,
    clearTimeout,
    Deno: {
      serve: (callback: typeof handler) => { handler = callback; },
      env: { get: (key: string) => env[key] },
    },
    require: (name: string) => {
      if (name.includes("ip-reputation")) {
        return {
          ...ipRep,
          lookupIpReputation: (ip: string) =>
            ipRep.lookupIpReputation(ip, {
              envGet: (key) => env[key],
              fetchImpl: fetcher,
            }),
        };
      }
      return { ...hardening, log: () => {} };
    },
    fetch: fetcher,
  });
  return handler;
}

test("ip-reputation rejects invalid and private/reserved IPs with zero outbound calls", async () => {
  ipRep.clearIpReputationCache();
  let calls = 0;
  const handler = loadHandler(async () => {
    calls++;
    return new Response("{}", { status: 200 });
  }, { PROXYCHECK_API_KEY: "test-key" });

  for (const ip of ["not-an-ip", "999.1.1.1", "01.02.03.04", ""]) {
    const res = await handler(new Request("https://example.invalid/", {
      method: "POST",
      headers: { "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.50" },
      body: JSON.stringify({ ip }),
    }));
    assert.equal(res.status, 400, `expected 400 for invalid IP ${ip}`);
  }

  for (const ip of ["10.0.0.1", "192.168.1.1", "127.0.0.1", "169.254.169.254", "::1", "::ffff:127.0.0.1"]) {
    const res = await handler(new Request("https://example.invalid/", {
      method: "POST",
      headers: { "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.51" },
      body: JSON.stringify({ ip }),
    }));
    assert.equal(res.status, 400, `expected 400 for private IP ${ip}`);
    const body = await res.json();
    assert.equal(body.error, "private_ip");
  }

  assert.equal(calls, 0);
});

test("ip-reputation OPTIONS preflight allows supabase-js x-client-info header", async () => {
  const handler = loadHandler(async () => new Response("{}", { status: 200 }));
  const res = await handler(new Request("https://example.invalid/", { method: "OPTIONS" }));
  assert.ok(res.headers.get("Access-Control-Allow-Headers")?.includes("x-client-info"));
});

test("ip-reputation rejects non-POST methods with 405", async () => {
  const handler = loadHandler(async () => new Response("{}", { status: 200 }));
  const res = await handler(new Request("https://example.invalid/", { method: "GET" }));
  assert.equal(res.status, 405);
});

test("ip-reputation enforces per-IP rate limiting", async () => {
  ipRep.clearIpReputationCache();
  const handler = loadHandler(async () => new Response("{}", { status: 200 }));
  const makeReq = (ip: string) => new Request("https://example.invalid/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": ip },
    body: JSON.stringify({ ip: "8.8.4.4" }),
  });

  for (let i = 0; i < 20; i++) {
    const res = await handler(makeReq("203.0.113.10"));
    assert.equal(res.status, 200);
  }
  const limited = await handler(makeReq("203.0.113.10"));
  assert.equal(limited.status, 429);

  const otherIp = await handler(makeReq("203.0.113.11"));
  assert.equal(otherIp.status, 200);
});

test("lookupIpReputation returns ip_reputation_unavailable when no provider secrets are set", async () => {
  ipRep.clearIpReputationCache();
  let calls = 0;
  const result = await ipRep.lookupIpReputation("185.220.101.1", {
    envGet: () => undefined,
    fetchImpl: async () => {
      calls++;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(result.error, "ip_reputation_unavailable");
  assert.deepEqual(result.providersUsed, []);
  assert.equal(calls, 0);
});

test("lookupIpReputation merges proxycheck.io, AbuseIPDB, and GreyNoise 404 clean", async () => {
  ipRep.clearIpReputationCache();
  const requested: string[] = [];
  const result = await ipRep.lookupIpReputation("185.220.101.1", {
    envGet: (k) => ({
      PROXYCHECK_API_KEY: "pc-key",
      ABUSEIPDB_API_KEY: "ab-key",
      GREYNOISE_API_KEY: "gn-key",
    })[k],
    fetchImpl: async (input) => {
      const url = String(input);
      requested.push(url);
      if (url.includes("proxycheck.io")) {
        return Response.json({
          status: "ok",
          "185.220.101.1": {
            proxy: "yes",
            type: "VPN",
            risk: 78,
            isocode: "DE",
            provider: "ExampleHost",
          },
        });
      }
      if (url.includes("abuseipdb.com")) {
        return Response.json({
          data: {
            abuseConfidenceScore: 88,
            totalReports: 42,
            isTor: true,
            countryCode: "DE",
            isp: "ExampleHost",
          },
        });
      }
      if (url.includes("greynoise.io")) {
        return new Response(null, { status: 404 });
      }
      return new Response("not found", { status: 404 });
    },
  });

  assert.equal(result.error, null);
  assert.deepEqual(result.providersUsed, ["proxycheck", "abuseipdb", "greynoise"]);
  assert.equal(result.fraudScore, 78);
  assert.equal(result.abuseConfidenceScore, 88);
  assert.equal(result.abuseReports, 42);
  assert.equal(result.isProxy, true);
  assert.equal(result.isVpn, true);
  assert.equal(result.isTor, true);
  assert.equal(result.greyNoiseClassification, "unknown");
  assert.equal(result.greyNoiseNoise, false);
  assert.equal(result.countryCode, "DE");
  assert.equal(result.isp, "ExampleHost");
  assert.equal(requested.length, 3);
});

test("lookupIpReputation supports Scamalytics primary and falls back to IP2Location.io on failure", async () => {
  ipRep.clearIpReputationCache();
  const called: string[] = [];

  const scamResult = await ipRep.lookupIpReputation("198.51.100.42", {
    envGet: (k) => ({
      IP_REPUTATION_PRIMARY: "scamalytics",
      SCAMALYTICS_USER: "klikniet",
      SCAMALYTICS_API_KEY: "scam-key",
      IP2LOCATION_API_KEY: "ip2-key",
    })[k],
    fetchImpl: async (input) => {
      const url = String(input);
      called.push(url);
      return Response.json({
        scamalytics: {
          status: "ok",
          scamalytics_score: 91,
          is_blacklisted_external: true,
          scamalytics_proxy: {
            is_vpn: true,
            is_tor: false,
            is_public_proxy: false,
          },
        },
        external_datasources: {
          maxmind_geolite2: {
            ip_country_code: "RU",
            as_org: "Bulletproof Net",
          },
        },
      });
    },
  });

  assert.equal(scamResult.error, null);
  assert.deepEqual(scamResult.providersUsed, ["scamalytics"]);
  assert.equal(scamResult.fraudScore, 91);
  assert.equal(scamResult.isBlacklisted, true);
  assert.equal(scamResult.isVpn, true);
  assert.equal(scamResult.countryCode, "RU");
  assert.ok(called[0].includes("scamalytics.com"));

  ipRep.clearIpReputationCache();
  const fallbackCalled: string[] = [];
  const fallbackResult = await ipRep.lookupIpReputation("198.51.100.43", {
    envGet: (k) => ({
      IP_REPUTATION_PRIMARY: "proxycheck",
      PROXYCHECK_API_KEY: "pc-key",
      SCAMALYTICS_USER: "klikniet",
      SCAMALYTICS_API_KEY: "scam-key",
      IP2LOCATION_API_KEY: "ip2-key",
    })[k],
    fetchImpl: async (input) => {
      const url = String(input);
      fallbackCalled.push(url);
      if (url.includes("proxycheck.io")) {
        return Response.json({ status: "denied", message: "quota exceeded" });
      }
      if (url.includes("scamalytics.com")) {
        return new Response(null, { status: 429 });
      }
      if (url.includes("ip2location.io")) {
        return Response.json({
          country_code: "NL",
          as: "Example Proxy AS",
          is_proxy: true,
          proxy: { is_vpn: false, is_tor: true },
        });
      }
      return new Response(null, { status: 404 });
    },
  });

  assert.equal(fallbackResult.error, null);
  assert.deepEqual(fallbackResult.providersUsed, ["ip2location"]);
  assert.equal(fallbackResult.countryCode, "NL");
  assert.equal(fallbackResult.isProxy, true);
  assert.equal(fallbackResult.isTor, true);
  assert.equal(fallbackCalled.length, 3);
});

test("lookupIpReputation serves cached results within TTL without duplicate fetches", async () => {
  ipRep.clearIpReputationCache();
  let calls = 0;
  let nowMs = 1_000_000;
  const opts = {
    envGet: (k: string) => (k === "PROXYCHECK_API_KEY" ? "pc-key" : undefined),
    now: () => nowMs,
    fetchImpl: async () => {
      calls++;
      return Response.json({
        status: "ok",
        "203.0.113.7": { proxy: "no", risk: 10, isocode: "BE" },
      });
    },
  };

  const first = await ipRep.lookupIpReputation("203.0.113.7", opts);
  const second = await ipRep.lookupIpReputation("203.0.113.7", opts);
  assert.equal(first.countryCode, "BE");
  assert.equal(second.countryCode, "BE");
  assert.equal(calls, 1);

  // Advance past 10-minute TTL
  nowMs += 11 * 60 * 1000;
  await ipRep.lookupIpReputation("203.0.113.7", opts);
  assert.equal(calls, 2);
});

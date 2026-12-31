import test from "node:test";
import assert from "node:assert/strict";
import { defaultConfig } from "../domain/config";
import {
  isPublicIpLiteral,
  fetchIpReputation,
  buildIpReputationReasons,
  buildIpReputationEvidence,
  type IpReputationResponse,
} from "./ip-reputation";
import {
  buildEmailHeaderResult,
  analyzeCombinedEml,
  type EmailHeaderAnalysis,
} from "./email-header-analysis";
import { analyzeLinkWithReputation } from "./link-reputation-analysis";
import { prepareLinkInput } from "./link-analysis";

function makeIpRep(overrides: Partial<IpReputationResponse> = {}): IpReputationResponse {
  return {
    ip: "185.220.101.1",
    providersUsed: ["proxycheck"],
    fraudScore: 10,
    abuseConfidenceScore: null,
    abuseReports: null,
    isProxy: false,
    isVpn: false,
    isTor: false,
    isBlacklisted: false,
    greyNoiseClassification: null,
    greyNoiseNoise: false,
    greyNoiseRiot: false,
    countryCode: "BE",
    isp: null,
    error: null,
    ...overrides,
  };
}

test("isPublicIpLiteral accepts public IPs and rejects private/reserved IPs and domains", () => {
  assert.equal(isPublicIpLiteral("185.220.101.1"), true);
  assert.equal(isPublicIpLiteral("8.8.8.8"), true);
  assert.equal(isPublicIpLiteral("2001:4860:4860::8888"), true);
  assert.equal(isPublicIpLiteral("10.0.0.1"), false);
  assert.equal(isPublicIpLiteral("192.168.1.1"), false);
  assert.equal(isPublicIpLiteral("127.0.0.1"), false);
  assert.equal(isPublicIpLiteral("169.254.169.254"), false);
  assert.equal(isPublicIpLiteral("::1"), false);
  assert.equal(isPublicIpLiteral("::ffff:127.0.0.1"), false);
  assert.equal(isPublicIpLiteral("example.be"), false);
});

test("fetchIpReputation respects feature flag, offline mode, and private IP blocking", async () => {
  const originalUseRemote = process.env.EXPO_PUBLIC_USE_REMOTE;
  try {
    process.env.EXPO_PUBLIC_USE_REMOTE = "true";
    const disabled = await fetchIpReputation("185.220.101.1", {
      ...defaultConfig.featureFlags,
      enableIpReputation: false,
    });
    assert.equal(disabled.error, "ip_reputation_disabled");

    const priv = await fetchIpReputation("192.168.1.1", defaultConfig.featureFlags);
    assert.equal(priv.error, "private_ip");

    process.env.EXPO_PUBLIC_USE_REMOTE = "false";
    const offline = await fetchIpReputation("185.220.101.1", defaultConfig.featureFlags);
    assert.equal(offline.error, "ip_reputation_unavailable");
  } finally {
    if (originalUseRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = originalUseRemote;
  }
});

test("buildIpReputationReasons maps tiers, suppresses GreyNoise RIOT benign, and degrades silently on error", () => {
  assert.deepEqual(buildIpReputationReasons(makeIpRep({ error: "ip_reputation_unavailable" }), "email"), []);
  assert.deepEqual(
    buildIpReputationReasons(
      makeIpRep({ fraudScore: 95, isBlacklisted: true, greyNoiseRiot: true, greyNoiseClassification: "benign" }),
      "link",
    ),
    [],
  );

  const high = buildIpReputationReasons(makeIpRep({ fraudScore: 90 }), "email");
  assert.equal(high[0]?.id, "ip-reputation-dangerous");
  assert.equal(high[0]?.severity, "high_risk");

  const suspicious = buildIpReputationReasons(makeIpRep({ fraudScore: 20, abuseConfidenceScore: 55 }), "link");
  assert.equal(suspicious[0]?.id, "ip-reputation-suspicious");
  assert.equal(suspicious[0]?.severity, "suspicious");

  const caution = buildIpReputationReasons(makeIpRep({ fraudScore: 10, isVpn: true }), "email");
  assert.equal(caution[0]?.id, "ip-reputation-proxy");
  assert.equal(caution[0]?.severity, "caution");
});

test("buildIpReputationEvidence formats concise summary and hides errors", () => {
  assert.equal(buildIpReputationEvidence(makeIpRep({ error: "ip_reputation_unavailable" })), null);
  const evidence = buildIpReputationEvidence(
    makeIpRep({ fraudScore: 88, abuseConfidenceScore: 76, isTor: true, isBlacklisted: true, countryCode: "RU" }),
  );
  assert.ok(evidence);
  assert.equal(evidence.highlighted, true);
  assert.ok(evidence.value.includes("88/100"));
  assert.ok(evidence.value.includes("76%"));
  assert.ok(evidence.value.includes("Tor"));
  assert.ok(evidence.value.includes("RU"));
});

test("buildEmailHeaderResult and analyzeCombinedEml incorporate IP reputation and high-risk relay country", () => {
  const cleanHeader: EmailHeaderAnalysis = {
    spf: "pass",
    dkim: "pass",
    dmarc: "pass",
    fromDomain: "example.be",
    replyToDomain: null,
    returnPathDomain: null,
    receivedCountries: [],
    receivedIps: ["185.220.101.1"],
    xMailer: null,
    error: null,
  };
  const ipRep = makeIpRep({ fraudScore: 90, countryCode: "RU" });
  const headerResult = buildEmailHeaderResult(cleanHeader, ipRep);
  assert.equal(headerResult.risk, "high_risk");
  assert.ok(headerResult.reasons.some((r) => r.id === "email-suspicious-relay"));
  assert.ok(headerResult.reasons.some((r) => r.id === "ip-reputation-dangerous"));
  assert.deepEqual(cleanHeader.receivedCountries, []);

  const combined = analyzeCombinedEml("Hoi, tot morgen!", cleanHeader, defaultConfig, [], ipRep);
  assert.equal(combined.risk, "high_risk");
  assert.ok(combined.reasons.some((r) => r.id === "ip-reputation-dangerous"));
});

test("analyzeLinkWithReputation checks ip-reputation for raw public IP URLs but not regular domains", async (context) => {
  const prevUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const prevRemote = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-key";
  process.env.EXPO_PUBLIC_USE_REMOTE = "true";

  const calledUrls: string[] = [];
  context.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    calledUrls.push(url);
    if (url.endsWith("ip-reputation")) {
      return Response.json(makeIpRep({ ip: "185.220.101.1", fraudScore: 92, isBlacklisted: true }));
    }
    if (url.endsWith("safe-browsing")) return Response.json({ threats: [], error: null });
    if (url.endsWith("threat-lookup")) return Response.json({ urlMatch: false, hostMatch: false, source: null, error: null });
    if (url.endsWith("domain-age")) return Response.json({ registeredDays: 1000, registrationDate: "2020-01-01", error: null });
    return Response.json({ maliciousCount: 0, suspiciousCount: 0, totalVendors: 10, error: null });
  });

  try {
    const ipResult = await analyzeLinkWithReputation(prepareLinkInput("http://185.220.101.1/login"), defaultConfig);
    assert.ok(calledUrls.some((u) => u.endsWith("ip-reputation")));
    assert.equal(ipResult.risk, "high_risk");
    assert.ok(ipResult.reasons.some((r) => r.id === "ip-reputation-dangerous"));

    calledUrls.length = 0;
    await analyzeLinkWithReputation(prepareLinkInput("https://example.com"), defaultConfig);
    assert.ok(calledUrls.every((u) => !u.endsWith("ip-reputation")));
  } finally {
    if (prevUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = prevKey;
    if (prevRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = prevRemote;
  }
});

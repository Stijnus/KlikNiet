import test from "node:test";
import assert from "node:assert/strict";
import { setLocale } from "../i18n/index";

// Ensure deterministic Dutch strings throughout all tests
void setLocale("nl");

import { analyzeLink, prepareLinkInput } from "./link-analysis";
import { analyzePhone, preparePhoneInput } from "./phone-analysis";
import { defaultConfig, type AppConfig } from "../domain/config";
import {
  analyzeScreenshotChecklist,
  createInitialScreenshotSignalSelection,
  validateScreenshotInput,
} from "./screenshot-analysis";
import { formatTimeAgo } from "../utils/time";

test("link analysis marks official Belgian HTTPS domains as low risk", () => {
  const result = analyzeLink(prepareLinkInput("https://www.kbc.be/login"));
  assert.equal(result.risk, "low");
});

test("link analysis uses country-specific trusted domains and brand keywords", () => {
  const nlConfig = {
    ...defaultConfig,
    country: "NL" as const,
    trustedDomains: ["digid.nl"],
  };
  const luConfig = {
    ...defaultConfig,
    country: "LU" as const,
    trustedDomains: ["guichet.public.lu"],
  };

  const trustedNl = analyzeLink(prepareLinkInput("https://digid.nl/inloggen"), nlConfig);
  const impersonatedNl = analyzeLink(prepareLinkInput("https://digid-login-control.example"), nlConfig);
  const trustedLu = analyzeLink(prepareLinkInput("https://guichet.public.lu/citoyens"), luConfig);
  const impersonatedLu = analyzeLink(prepareLinkInput("https://luxtrust-secure-login.example"), luConfig);

  assert.equal(trustedNl.risk, "low");
  assert.equal(impersonatedNl.risk, "high_risk");
  assert.equal(trustedLu.risk, "low");
  assert.equal(impersonatedLu.risk, "high_risk");
});

test("link analysis escalates suspicious shorteners and brand impersonation", () => {
  const shortenerResult = analyzeLink(prepareLinkInput("https://bit.ly/reset-bank"));
  const impersonationResult = analyzeLink(prepareLinkInput("http://secure-login-belfius-verify.com"));

  assert.equal(shortenerResult.risk, "suspicious");
  assert.equal(impersonationResult.risk, "high_risk");
});

test("link preparation rejects malformed URLs", () => {
  const input = prepareLinkInput("https://bad url");
  assert.ok(input.validationError);
});

test("link preparation rejects URLs over 2048 characters", () => {
  const input = prepareLinkInput(`https://example.be/${"a".repeat(2049)}`);
  assert.equal(input.validationError, "Deze link is te lang om betrouwbaar op je toestel te controleren.");
});

test("link analysis covers punycode, IP hosts, @-sign URLs, suspicious TLDs, and long queries", () => {
  const punycode = analyzeLink(prepareLinkInput("https://xn--belfus-3ya.be/login"));
  const ipHost = analyzeLink(prepareLinkInput("https://192.168.10.20/login"));
  const atSign = analyzeLink(prepareLinkInput("https://safeonweb.be@evil.example/login"));
  const tld = analyzeLink(prepareLinkInput("https://promo-bank.zip/login"));
  const longQuery = analyzeLink(prepareLinkInput(`https://example.be/path?token=${"a".repeat(100)}`));

  assert.ok(punycode.reasons.some((reason) => reason.id === "host-shape"));
  assert.ok(ipHost.reasons.some((reason) => reason.id === "host-shape"));
  assert.ok(atSign.reasons.some((reason) => reason.id === "at-sign"));
  assert.ok(tld.reasons.some((reason) => reason.id === "host-shape"));
  assert.ok(longQuery.reasons.some((reason) => reason.id === "long-query"));
});

test("link low-risk copy does not promise safety", () => {
  const result = analyzeLink(prepareLinkInput("https://www.kbc.be/login"));
  assert.equal(result.risk, "low");
  assert.ok(!/veilig|safe|garantie/i.test(`${result.headline} ${result.summary}`));
});

test("phone analysis keeps regular Belgian mobile numbers low risk", () => {
  const result = analyzePhone(preparePhoneInput("+32 470 12 34 56"));
  assert.equal(result.risk, "low");
});

test("phone preparation and analysis use selected Benelux country defaults", () => {
  const be = analyzePhone(preparePhoneInput("0470 12 34 56", "BE"), "BE");
  const nl = analyzePhone(preparePhoneInput("06 12345678", "NL"), "NL");
  const lu = analyzePhone(preparePhoneInput("621 123 456", "LU"), "LU");

  assert.equal(be.evidence[1].value, "+32");
  assert.equal(nl.evidence[1].value, "+31");
  assert.equal(lu.evidence[1].value, "+352");
  assert.equal(be.risk, "low");
  assert.equal(nl.risk, "low");
  assert.equal(lu.risk, "low");
});

test("phone analysis flags unusual international or premium-like numbers", () => {
  const international = analyzePhone(preparePhoneInput("+255 700 123456"));
  const highRisk = analyzePhone(preparePhoneInput("+882 1300 900123"));

  assert.equal(international.risk, "caution");
  assert.equal(highRisk.risk, "high_risk");
});

test("phone preparation rejects malformed numbers", () => {
  const input = preparePhoneInput("12-abc");
  assert.ok(input.validationError);
});

test("screenshot validation requires an asset", () => {
  const validationError = validateScreenshotInput({
    asset: null,
    signalSelections: createInitialScreenshotSignalSelection(),
    validationError: null,
  });

  assert.ok(validationError);
});

test("screenshot analysis stays low without selected phishing signals", () => {
  const result = analyzeScreenshotChecklist({
    asset: {
      uri: "file:///tmp/screenshot.png",
      fileName: "screenshot.png",
      width: 1080,
      height: 1920,
      selectedAt: new Date().toISOString(),
    },
    signalSelections: createInitialScreenshotSignalSelection(),
    validationError: null,
  });

  assert.equal(result.risk, "low");
});

test("link preparation accepts clipboard-pasted URLs with implicit protocol", () => {
  const input = prepareLinkInput("belfius.be/login");
  assert.equal(input.validationError, null);
  assert.equal(input.hadImplicitProtocol, true);
  assert.ok(input.normalized.startsWith("https://"));
});

test("screenshot analysis becomes high risk when critical signals stack up", () => {
  const signalSelections = createInitialScreenshotSignalSelection();
  signalSelections.credential_request = true;
  signalSelections.payment_request = true;

  const result = analyzeScreenshotChecklist({
    asset: {
      uri: "file:///tmp/screenshot.png",
      fileName: "screenshot.png",
      width: 1080,
      height: 1920,
      selectedAt: new Date().toISOString(),
    },
    signalSelections,
    validationError: null,
  });

  assert.equal(result.risk, "high_risk");
});

import { analyzeMessage, prepareMessageInput } from "./message-analysis";

// --- Message analysis ---

test("message analysis rejects empty input", () => {
  const input = prepareMessageInput("", "sms");
  assert.ok(input.validationError);
});

test("message analysis returns low risk for a clean neutral message", () => {
  const input = prepareMessageInput("Hallo, hoe gaat het? Tot later.", "sms");
  assert.equal(input.validationError, null);
  const result = analyzeMessage(input);
  assert.equal(result.risk, "low");
  assert.equal(result.kind, "message");
});

test("message analysis detects urgency language as suspicious", () => {
  const input = prepareMessageInput("Uw rekening is geblokkeerd. Handel dringend.", "sms");
  assert.equal(input.validationError, null);
  const result = analyzeMessage(input);
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("message analysis detects credential request as high_risk", () => {
  const input = prepareMessageInput("Geef uw itsme pincode door om uw account te beveiligen.", "whatsapp");
  const result = analyzeMessage(input);
  assert.equal(result.risk, "high_risk");
});

test("message analysis detects payment pressure as high_risk", () => {
  const input = prepareMessageInput("Koop een cadeaukaart van 100 euro en stuur de code door.", "sms");
  const result = analyzeMessage(input);
  assert.equal(result.risk, "high_risk");
});

test("message analysis detects brand impersonation as suspicious", () => {
  const input = prepareMessageInput("Dit is uw bank belfius, er is een probleem met uw account.", "sms");
  const result = analyzeMessage(input);
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("message analysis detects suspicious link embedded in message", () => {
  const input = prepareMessageInput("Klik hier: http://secure-login-belfius-verify.com/account", "sms");
  assert.equal(input.extractedLinks.length, 1);
  const result = analyzeMessage(input);
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("message analysis stacks multiple signals to high_risk", () => {
  const input = prepareMessageInput(
    "Dringend: uw belfius rekening wordt geblokkeerd. Geef uw pincode door via http://secure-login-belfius-verify.com",
    "sms"
  );
  const result = analyzeMessage(input);
  assert.equal(result.risk, "high_risk");
});

import { analyzeQr, prepareQrInput } from "./qr-analysis";

// --- QR analysis ---

test("qr analysis delegates URL QR to link analysis and returns qr kind", () => {
  const input = prepareQrInput("https://bit.ly/suspicious-qr");
  assert.equal(input.contentType, "url");
  const result = analyzeQr(input);
  assert.equal(result.kind, "qr");
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("qr analysis returns caution result for wifi QR", () => {
  const input = prepareQrInput("WIFI:S:MyNetwork;T:WPA;P:password123;;");
  assert.equal(input.contentType, "wifi");
  const result = analyzeQr(input);
  assert.equal(result.risk, "caution");
  assert.equal(result.kind, "qr");
  assert.ok(result.reasons.some((r) => r.id === "wifi_qr"));
});

test("qr analysis rejects empty content", () => {
  const input = prepareQrInput("");
  assert.ok(input.validationError);
});

test("qr analysis returns suspicious for URL QR with unreadable link", () => {
  const input = prepareQrInput("https://bad url with spaces");
  assert.equal(input.contentType, "url");
  assert.ok(input.decodedUrl?.validationError);
  const result = analyzeQr(input);
  assert.equal(result.risk, "suspicious");
});

// --- formatTimeAgo ---

test("formatTimeAgo returns 'zojuist' for dates less than 60 seconds ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 30_000).toISOString(), now), "zojuist");
});

test("formatTimeAgo returns Dutch minutes for 1-59 minutes ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 10 * 60_000).toISOString(), now), "10 minuten geleden");
  assert.equal(formatTimeAgo(new Date(now - 1 * 60_000).toISOString(), now), "1 minuut geleden");
});

test("formatTimeAgo returns Dutch hours for 1-23 hours ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 3 * 3_600_000).toISOString(), now), "3 uur geleden");
  assert.equal(formatTimeAgo(new Date(now - 1 * 3_600_000).toISOString(), now), "1 uur geleden");
});

test("formatTimeAgo returns Dutch days for 1-6 days ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 2 * 86_400_000).toISOString(), now), "2 dagen geleden");
  assert.equal(formatTimeAgo(new Date(now - 1 * 86_400_000).toISOString(), now), "1 dag geleden");
});

test("formatTimeAgo returns Dutch weeks for 7+ days ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 7 * 86_400_000).toISOString(), now), "1 week geleden");
  assert.equal(formatTimeAgo(new Date(now - 14 * 86_400_000).toISOString(), now), "2 weken geleden");
});

test("defaultConfig contains expected Belgian bank domains", () => {
  assert.ok(Array.isArray(defaultConfig.trustedDomains));
  assert.ok(defaultConfig.trustedDomains.includes("belfius.be"));
  assert.ok(defaultConfig.trustedDomains.includes("kbc.be"));
  assert.ok(defaultConfig.trustedDomains.includes("ing.be"));
  assert.equal(defaultConfig.schemaVersion, 1);
});

test("defaultConfig exposes closed-beta provider flags and maintenance message", () => {
  assert.equal(defaultConfig.featureFlags.enableDomainAge, true);
  assert.equal(defaultConfig.featureFlags.enableSafeBrowsing, true);
  assert.equal(defaultConfig.featureFlags.enableVirusTotal, true);
  assert.equal(defaultConfig.maintenanceMessage, null);
});

test("defaultConfig emergency contacts include safeonweb and police", () => {
  const ids = defaultConfig.emergencyContacts.map((c) => c.id);
  assert.ok(ids.includes("safeonweb"));
  assert.ok(ids.includes("police"));
});

import { LocalAlertRepository } from "../repositories/local/alerts";
import { LocalConfigRepository } from "../repositories/local/config";
import { parseSafeonwebRss, AlertRepositoryWithFallback } from "../repositories/safeonweb-rss";

test("LocalAlertRepository.getAlerts returns non-empty AlertItem array", async () => {
  const repo = new LocalAlertRepository();
  const alerts = await repo.getAlerts();
  assert.ok(Array.isArray(alerts));
  assert.ok(alerts.length > 0);
  assert.ok(typeof alerts[0].id === "string");
  assert.ok(typeof alerts[0].title === "string");
  assert.ok(typeof alerts[0].createdAt === "string");
});

test("LocalConfigRepository.getConfig returns defaultConfig", async () => {
  const repo = new LocalConfigRepository();
  const config = await repo.getConfig();
  assert.deepEqual(config, defaultConfig);
});

test("parseSafeonwebRss maps RSS items to alert cards", () => {
  const alerts = parseSafeonwebRss(`<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        <item>
          <title>Waarschuwing: valse berichten in naam van itsme</title>
          <link>https://safeonweb.be/nl/nieuws/waarschuwing-valse-berichten-itsme</link>
          <description><![CDATA[Er circuleren phishingberichten die vragen om bankgegevens. Klik niet op de link.]]></description>
          <category>Phishing</category>
          <pubDate>Thu, 12 Mar 2026 10:00:00 +0100</pubDate>
          <guid>https://safeonweb.be/nl/nieuws/waarschuwing-valse-berichten-itsme</guid>
        </item>
      </channel>
    </rss>`);

  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].id, "safeonweb-waarschuwing-valse-berichten-itsme");
  assert.equal(alerts[0].title, "Waarschuwing: valse berichten in naam van itsme");
  assert.equal(alerts[0].summary, "Er circuleren phishingberichten die vragen om bankgegevens. Klik niet op de link.");
  assert.equal(alerts[0].tag, "Phishing");
  assert.equal(alerts[0].risk, "high_risk");
  assert.equal(alerts[0].createdAt, "2026-03-12T09:00:00.000Z");
  assert.equal(alerts[0].source, "Safeonweb");
});

test("parseSafeonwebRss decodes entities and strips HTML", () => {
  const alerts = parseSafeonwebRss(`
    <rss><channel><item>
      <title>Frauduleuze sms&apos;en &amp; e-mails</title>
      <link>https://safeonweb.be/nl/news/frauduleuze-smsen</link>
      <description>&lt;p&gt;Let op voor &quot;te mooi om waar te zijn&quot; berichten.&lt;/p&gt;</description>
      <pubDate>Fri, 13 Mar 2026 08:30:00 GMT</pubDate>
    </item></channel></rss>`);

  assert.equal(alerts[0].title, "Frauduleuze sms'en & e-mails");
  assert.equal(alerts[0].summary, "Let op voor \"te mooi om waar te zijn\" berichten.");
  assert.equal(alerts[0].tag, "Safeonweb");
});

test("AlertRepositoryWithFallback returns fallback alerts when live source fails", async () => {
  const fallbackAlerts = await new LocalAlertRepository().getAlerts();
  const repo = new AlertRepositoryWithFallback(
    { getAlerts: async () => { throw new Error("network down"); } },
    { getAlerts: async () => fallbackAlerts }
  );

  const alerts = await repo.getAlerts();
  assert.deepEqual(alerts, fallbackAlerts);
});

test("repository factory imports without Supabase environment variables", async () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const originalUseRemote = process.env.EXPO_PUBLIC_USE_REMOTE;

  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  process.env.EXPO_PUBLIC_USE_REMOTE = "false";

  try {
    const factory = await import("../repositories/factory");
    assert.ok(factory.alertRepository);
    assert.ok(factory.configRepository);
  } finally {
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
    if (originalUseRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = originalUseRemote;
  }
});

test("analyzeLink respects custom trustedDomains from config", () => {
  const customConfig: AppConfig = {
    ...defaultConfig,
    trustedDomains: ["custom-bank.be"],
  };
  // custom-bank.be should be low risk with custom config
  const trusted = analyzeLink(prepareLinkInput("https://custom-bank.be/login"), customConfig);
  assert.equal(trusted.risk, "low");

  // kbc.be is NOT trusted with custom config, and has brand keyword → high_risk
  const notTrusted = analyzeLink(prepareLinkInput("https://kbc.be/login"), customConfig);
  assert.equal(notTrusted.risk, "high_risk");
});

test("regression: official brand domains are not flagged, (0) trunk prefix & LU landlines & sms QR parse correctly", () => {
  for (const url of [
    "https://www.paypal.com",
    "https://www.bol.com",
    "https://www.dhl.com",
    "https://www.vinted.be",
    "https://www.2dehands.be",
  ]) {
    const res = analyzeLink(prepareLinkInput(url), defaultConfig);
    assert.ok(res.risk !== "high_risk", `${url} should not be high_risk (got ${res.risk})`);
  }

  const premiumWithTrunk = preparePhoneInput("+32 (0)900 12 345", "BE");
  assert.equal(premiumWithTrunk.normalized, "+3290012345");
  assert.equal(analyzePhone(premiumWithTrunk, "BE").risk, "suspicious");

  const luLandline = preparePhoneInput("40123456", "LU");
  assert.equal(luLandline.isLocalFormat, true);
  assert.equal(luLandline.countryCode, "352");
  assert.equal(analyzePhone(luLandline, "LU").risk, "low");

  const smsQr = analyzeQr(prepareQrInput("sms:+3290012345?body=CONFIRM"), defaultConfig);
  assert.equal(smsQr.risk, "suspicious");
  assert.ok(smsQr.evidence.some((e) => e.value === "CONFIRM"));
});

test("regression: lookalike brand sender domain is flagged as display-name spoof", () => {
  const res = buildEmailHeaderResult({
    spf: "pass",
    dkim: "pass",
    dmarc: "pass",
    fromDomain: "belfius-verify.xyz",
    fromDisplayName: "Belfius",
    replyToDomain: null,
    returnPathDomain: "belfius-verify.xyz",
    receivedCountries: [],
    xMailer: null,
    error: null,
  });
  assert.equal(res.risk, "high_risk");
  assert.ok(res.reasons.some((r) => r.id === "email-displayname-spoof"));
});

import { getEmergencyActions } from "../repositories/emergency";

test("getEmergencyActions returns safeonweb contact for low risk", () => {
  const actions = getEmergencyActions("low", "link", defaultConfig);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].id, "safeonweb");
});

test("getEmergencyActions returns police and safeonweb for high_risk link", () => {
  const actions = getEmergencyActions("high_risk", "link", defaultConfig);
  const ids = actions.map((a) => a.id);
  assert.ok(ids.includes("police"));
  assert.ok(ids.includes("safeonweb"));
});

test("getEmergencyActions uses contacts from provided config", () => {
  const customConfig: AppConfig = {
    ...defaultConfig,
    emergencyContacts: [
      { id: "safeonweb", label: "Safeonweb", description: "", kind: "web", href: "https://safeonweb.be/nl", variant: "primary" },
    ],
  };
  // No police contact in config → high_risk returns what's available
  const actions = getEmergencyActions("high_risk", "link", customConfig);
  assert.ok(actions.every((a) => a.id === "safeonweb"));
});

import { buildDomainAgeReasons, fetchDomainAge } from "../services/domain-age";
import { deriveRiskFromReasons } from "../services/analysis-helpers";

test("buildDomainAgeReasons flags domain registered < 7 days as high_risk", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 5, registrationDate: "2026-03-28T00:00:00Z", error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "domain-age-critical");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildDomainAgeReasons flags domain registered 7-30 days as suspicious", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 15, registrationDate: "2026-03-18T00:00:00Z", error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "domain-age-warning");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildDomainAgeReasons flags domain registered 30-90 days as caution", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 60, registrationDate: "2026-02-01T00:00:00Z", error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "domain-age-notice");
  assert.equal(reasons[0].severity, "caution");
});

test("buildDomainAgeReasons returns empty for domain > 90 days", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 200, registrationDate: "2025-09-15T00:00:00Z", error: null });
  assert.equal(reasons.length, 0);
});

test("buildDomainAgeReasons returns service-unavailable on error", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "service-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("fetchDomainAge skips provider when feature flag is disabled", async () => {
  const originalUseRemote = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_USE_REMOTE = "true";
  try {
    const response = await fetchDomainAge("example.be", { ...defaultConfig.featureFlags, enableDomainAge: false });
    assert.equal(response.error, "domain_age_disabled");
    assert.deepEqual(buildDomainAgeReasons(response), []);
  } finally {
    if (originalUseRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = originalUseRemote;
  }
});

test("domain-age high_risk merged with local suspicious yields high_risk overall", () => {
  const localReasons: import("../domain/scan").ScanReason[] = [
    { id: "shortener", label: "Verkorte link", detail: "test", severity: "suspicious" },
  ];
  const domainAgeReasons = buildDomainAgeReasons({ registeredDays: 3, registrationDate: "2026-03-30T00:00:00Z", error: null });
  const merged = [...localReasons, ...domainAgeReasons];
  const risk = deriveRiskFromReasons(merged, "low");
  assert.equal(risk, "high_risk");
});

import {
  buildSafeBrowsingReasons,
  buildSafeBrowsingEvidence,
  fetchSafeBrowsing,
} from "../services/url-reputation";

// --- Safe Browsing reason builder ---

test("buildSafeBrowsingReasons returns phishing high_risk for SOCIAL_ENGINEERING", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["SOCIAL_ENGINEERING"], error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-phishing");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildSafeBrowsingReasons returns malware high_risk for MALWARE", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["MALWARE"], error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-malware");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildSafeBrowsingReasons returns suspicious for UNWANTED_SOFTWARE", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["UNWANTED_SOFTWARE"], error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-unwanted");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildSafeBrowsingReasons returns empty for no threats", () => {
  const reasons = buildSafeBrowsingReasons({ threats: [], error: null });
  assert.equal(reasons.length, 0);
});

test("buildSafeBrowsingReasons returns safe-browsing-unavailable on error", () => {
  const reasons = buildSafeBrowsingReasons({ threats: [], error: "safe_browsing_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("fetchSafeBrowsing skips provider when feature flag is disabled", async () => {
  const originalUseRemote = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_USE_REMOTE = "true";
  try {
    const response = await fetchSafeBrowsing("https://example.be", {
      ...defaultConfig.featureFlags,
      enableSafeBrowsing: false,
    });
    assert.equal(response.error, "safe_browsing_disabled");
    assert.deepEqual(buildSafeBrowsingReasons(response), []);
  } finally {
    if (originalUseRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = originalUseRemote;
  }
});

test("buildSafeBrowsingReasons returns multiple reasons for multiple threats", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["SOCIAL_ENGINEERING", "MALWARE"], error: null });
  assert.equal(reasons.length, 2);
  assert.ok(reasons.some((r) => r.id === "safe-browsing-phishing"));
  assert.ok(reasons.some((r) => r.id === "safe-browsing-malware"));
});

test("buildSafeBrowsingEvidence shows threat when flagged", () => {
  const evidence = buildSafeBrowsingEvidence({ threats: ["SOCIAL_ENGINEERING"], error: null });
  assert.ok(evidence);
  assert.equal(evidence.label, "Google Safe Browsing");
  assert.equal(evidence.highlighted, true);
});

test("buildSafeBrowsingEvidence shows clean when no threats", () => {
  const evidence = buildSafeBrowsingEvidence({ threats: [], error: null });
  assert.ok(evidence);
  assert.equal(evidence.value, "Geen meldingen");
  assert.equal(evidence.highlighted, false);
});

test("buildSafeBrowsingEvidence returns null on error", () => {
  const evidence = buildSafeBrowsingEvidence({ threats: [], error: "safe_browsing_unavailable" });
  assert.equal(evidence, null);
});

import {
  buildVirusTotalReasons,
  buildVirusTotalEvidence,
  fetchVirusTotal,
} from "../services/url-reputation";

// --- VirusTotal reason builder ---

test("buildVirusTotalReasons returns high_risk for maliciousCount >= 5", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 7, suspiciousCount: 1, totalVendors: 70, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "virustotal-dangerous");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildVirusTotalReasons returns suspicious for maliciousCount 3-4", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 3, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "virustotal-flagged");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildVirusTotalReasons ignores maliciousCount 1-2 as false positive", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 2, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(reasons.length, 0);
});

test("buildVirusTotalReasons returns empty for maliciousCount 0", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 0, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(reasons.length, 0);
});

test("buildVirusTotalReasons returns virustotal-unavailable on error", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "virustotal-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("fetchVirusTotal skips provider when feature flag is disabled", async () => {
  const originalUseRemote = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_USE_REMOTE = "true";
  try {
    const response = await fetchVirusTotal("https://example.be", {
      ...defaultConfig.featureFlags,
      enableVirusTotal: false,
    });
    assert.equal(response.error, "virustotal_disabled");
    assert.deepEqual(buildVirusTotalReasons(response), []);
  } finally {
    if (originalUseRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = originalUseRemote;
  }
});

test("buildVirusTotalEvidence shows vendor count", () => {
  const evidence = buildVirusTotalEvidence({ maliciousCount: 3, suspiciousCount: 1, totalVendors: 70, error: null });
  assert.ok(evidence);
  assert.equal(evidence.label, "VirusTotal");
  assert.equal(evidence.value, "3/70 scanners");
  assert.equal(evidence.highlighted, true);
});

test("buildVirusTotalEvidence returns null on error", () => {
  const evidence = buildVirusTotalEvidence({ maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" });
  assert.equal(evidence, null);
});

// --- Integration: merged risk ---

test("Safe Browsing high_risk merged with local caution yields high_risk overall", () => {
  const localReasons: import("../domain/scan").ScanReason[] = [
    { id: "http", label: "Geen beveiligde verbinding", detail: "test", severity: "caution" },
  ];
  const sbReasons = buildSafeBrowsingReasons({ threats: ["SOCIAL_ENGINEERING"], error: null });
  const merged = [...localReasons, ...sbReasons];
  const risk = deriveRiskFromReasons(merged, "low");
  assert.equal(risk, "high_risk");
});

test("VirusTotal threshold: 2 vendors produces no reason, 3 does", () => {
  const noReason = buildVirusTotalReasons({ maliciousCount: 2, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(noReason.length, 0);
  const hasReason = buildVirusTotalReasons({ maliciousCount: 3, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(hasReason.length, 1);
  assert.equal(hasReason[0].id, "virustotal-flagged");
});

import {
  buildTellowsReasons,
  buildTellowsEvidence,
  fetchTellows,
} from "../services/phone-reputation";

// --- Tellows reason builder ---

test("buildTellowsReasons returns high_risk for score >= 8", () => {
  const reasons = buildTellowsReasons({ score: 8, callType: "Unknown", numComments: 10, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-dangerous");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildTellowsReasons returns suspicious for score 6", () => {
  const reasons = buildTellowsReasons({ score: 6, callType: "Nuisance call", numComments: 5, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-suspicious");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildTellowsReasons returns caution for score 5", () => {
  const reasons = buildTellowsReasons({ score: 5, callType: "Debt collector", numComments: 3, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-caution");
  assert.equal(reasons[0].severity, "caution");
});

test("buildTellowsReasons returns empty array for score < 4", () => {
  const reasons = buildTellowsReasons({ score: 3, callType: "Unknown", numComments: 1, error: null });
  assert.equal(reasons.length, 0);
});

test("buildTellowsReasons returns empty array for score null with no error", () => {
  const reasons = buildTellowsReasons({ score: null, callType: null, numComments: null, error: null });
  assert.equal(reasons.length, 0);
});

test("buildTellowsReasons returns tellows-unavailable on error", () => {
  const reasons = buildTellowsReasons({ score: null, callType: null, numComments: null, error: "tellows_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("fetchTellows skips provider when feature flag is disabled", async () => {
  const originalUseRemote = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_USE_REMOTE = "true";
  try {
    const response = await fetchTellows("+32470123456", {
      ...defaultConfig.featureFlags,
      enableTellows: false,
    });
    assert.equal(response.error, "tellows_disabled");
    assert.deepEqual(buildTellowsReasons(response), []);
  } finally {
    if (originalUseRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = originalUseRemote;
  }
});

test("buildTellowsReasons includes Dutch call type in label for scam", () => {
  const reasons = buildTellowsReasons({ score: 9, callType: "Scam call", numComments: 20, error: null });
  assert.equal(reasons.length, 1);
  assert.ok(reasons[0].label.includes("oplichting"));
});

test("buildTellowsReasons includes Dutch call type for phishing", () => {
  const reasons = buildTellowsReasons({ score: 8, callType: "Phishing", numComments: 15, error: null });
  assert.ok(reasons[0].label.includes("phishing"));
});

// --- Tellows evidence builder ---

test("buildTellowsEvidence shows score and comment count when data present", () => {
  const evidence = buildTellowsEvidence({ score: 8, callType: "Scam call", numComments: 42, error: null });
  assert.ok(evidence);
  assert.equal(evidence.label, "Tellows");
  assert.equal(evidence.value, "Score 8/10 · 42 meldingen");
  assert.equal(evidence.highlighted, true);
});

test("buildTellowsEvidence not highlighted for score < 6", () => {
  const evidence = buildTellowsEvidence({ score: 3, callType: "Unknown", numComments: 2, error: null });
  assert.ok(evidence);
  assert.equal(evidence.value, "Score 3/10 · 2 meldingen");
  assert.equal(evidence.highlighted, false);
});

test("buildTellowsEvidence shows Geen meldingen when no data", () => {
  const evidence = buildTellowsEvidence({ score: null, callType: null, numComments: null, error: null });
  assert.ok(evidence);
  assert.equal(evidence.value, "Geen meldingen");
  assert.equal(evidence.highlighted, false);
});

test("buildTellowsEvidence returns null on error", () => {
  const evidence = buildTellowsEvidence({ score: null, callType: null, numComments: null, error: "tellows_unavailable" });
  assert.equal(evidence, null);
});

// --- Integration: merged risk ---

test("Tellows high_risk merged with local caution yields high_risk overall", () => {
  const localReasons: import("../domain/scan").ScanReason[] = [
    { id: "neutral-phone", label: "Beperkte technische signalen", detail: "test", severity: "caution" },
  ];
  const tellowsReasons = buildTellowsReasons({ score: 9, callType: "Scam call", numComments: 25, error: null });
  const merged = [...localReasons, ...tellowsReasons];
  const risk = deriveRiskFromReasons(merged, "caution");
  assert.equal(risk, "high_risk");
});

// --- IPQualityScore reason & evidence builders ---

test("buildTellowsReasons handles IPQS high_risk for fraudScore >= 85, spammer, or recentAbuse", () => {
  for (const patch of [
    { fraudScore: 88, isSpammer: false, recentAbuse: false },
    { fraudScore: 40, isSpammer: true, recentAbuse: false },
    { fraudScore: 20, isSpammer: false, recentAbuse: true },
  ]) {
    const reasons = buildTellowsReasons({
      provider: "ipqs",
      score: 9,
      callType: "Scam call",
      numComments: null,
      ...patch,
      isRisky: false,
      isVoip: false,
      error: null,
    });
    assert.equal(reasons.length, 1);
    assert.equal(reasons[0].id, "ipqs-dangerous");
    assert.equal(reasons[0].severity, "high_risk");
  }
});

test("buildTellowsReasons handles IPQS suspicious for fraudScore >= 75 or isRisky", () => {
  for (const patch of [{ fraudScore: 76, isRisky: false }, { fraudScore: 30, isRisky: true }]) {
    const reasons = buildTellowsReasons({
      provider: "ipqs",
      score: 7,
      callType: "Nuisance call",
      numComments: null,
      ...patch,
      isSpammer: false,
      recentAbuse: false,
      isVoip: false,
      error: null,
    });
    assert.equal(reasons.length, 1);
    assert.equal(reasons[0].id, "ipqs-suspicious");
    assert.equal(reasons[0].severity, "suspicious");
  }
});

test("buildTellowsReasons handles IPQS VoIP caution and clean low score", () => {
  const voip = buildTellowsReasons({
    provider: "ipqs",
    score: 5,
    callType: null,
    numComments: null,
    fraudScore: 25,
    isVoip: true,
    isSpammer: false,
    recentAbuse: false,
    isRisky: false,
    error: null,
  });
  assert.equal(voip.length, 1);
  assert.equal(voip[0].id, "ipqs-voip");
  assert.equal(voip[0].severity, "caution");

  const clean = buildTellowsReasons({
    provider: "ipqs",
    score: 1,
    callType: null,
    numComments: null,
    fraudScore: 10,
    isVoip: false,
    isSpammer: false,
    recentAbuse: false,
    isRisky: false,
    error: null,
  });
  assert.equal(clean.length, 0);
});

test("buildTellowsEvidence formats IPQS score, VoIP, carrier, and highlight", () => {
  const risky = buildTellowsEvidence({
    provider: "ipqs",
    score: 9,
    callType: "Scam call",
    numComments: null,
    fraudScore: 92,
    isVoip: true,
    isSpammer: true,
    recentAbuse: true,
    isRisky: true,
    carrier: "Twilio",
    error: null,
  });
  assert.ok(risky);
  assert.equal(risky.label, "IPQualityScore");
  assert.equal(risky.value, "Risicoscore 92/100 · VoIP · Twilio");
  assert.equal(risky.highlighted, true);

  const clean = buildTellowsEvidence({
    provider: "ipqs",
    score: 1,
    callType: null,
    numComments: null,
    fraudScore: 10,
    isVoip: false,
    isSpammer: false,
    recentAbuse: false,
    isRisky: false,
    carrier: "Proximus",
    error: null,
  });
  assert.ok(clean);
  assert.equal(clean.label, "IPQualityScore");
  assert.equal(clean.value, "Risicoscore 10/100 · Proximus");
  assert.equal(clean.highlighted, false);
});

import {
  buildEmailHeaderResult,
  buildEmailHeaderReasons,
  buildEmailHeaderEvidence,
  prepareEmailHeaderInput,
  fetchEmailHeaderAnalysis,
} from "./email-header-analysis";
import type { EmailHeaderAnalysis } from "./email-header-analysis";

test("email header: DMARC fail → email-dmarc-fail (high_risk)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "fail",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-dmarc-fail" && r.severity === "high_risk"));
});

test("email header: Reply-To mismatch → email-replyto-mismatch (high_risk)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: "belfius-info.net", returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-replyto-mismatch" && r.severity === "high_risk"));
});

test("email header: SPF fail → email-spf-fail (suspicious)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "fail", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-spf-fail" && r.severity === "suspicious"));
});

test("email header: SPF softfail → email-spf-fail (caution)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "softfail", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  const reason = reasons.find((r) => r.id === "email-spf-fail");
  assert.ok(reason);
  assert.equal(reason.severity, "caution");
});

test("email header: DKIM fail → email-dkim-fail (suspicious)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "fail", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-dkim-fail" && r.severity === "suspicious"));
});

test("email header: Return-Path mismatch → email-returnpath-mismatch (suspicious)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: "mailer99.biz",
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-returnpath-mismatch" && r.severity === "suspicious"));
});

test("email header: Reply-To same as From domain → no replyto reason", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: "belfius.be", returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(!reasons.some((r) => r.id === "email-replyto-mismatch"));
});

test("email header: suspicious relay country (RU) → email-suspicious-relay (caution)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: ["BE", "RU"], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-suspicious-relay" && r.severity === "caution"));
});

test("email header: safe relay country (BE) → no relay reason", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: ["BE", "NL"], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(!reasons.some((r) => r.id === "email-suspicious-relay"));
});

test("email header: known bulk mailer → email-bulk-mailer (caution)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: "PHPMailer v6.5.0", error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-bulk-mailer" && r.severity === "caution"));
});

test("email header: all pass, no mismatches → empty reasons", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: ["BE"], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.deepEqual(reasons, []);
});

test("email header: errors cannot produce a risk verdict", () => {
  const response: EmailHeaderAnalysis = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: "parse_error",
  };
  assert.throws(() => buildEmailHeaderReasons(response));
  assert.throws(() => buildEmailHeaderResult(response));
});

test("email header: disabled provider cannot produce a verdict", async () => {
  const originalUseRemote = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_USE_REMOTE = "true";
  try {
    const response = await fetchEmailHeaderAnalysis("From: test@example.be\nSubject: example header", {
      ...defaultConfig.featureFlags,
      enableEmailHeader: false,
    });
    assert.equal(response.error, "email_header_disabled");
    assert.throws(() => buildEmailHeaderResult(response));
  } finally {
    if (originalUseRemote === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = originalUseRemote;
  }
});

test("email header evidence: SPF pass shows pass, not highlighted", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const evidence = buildEmailHeaderEvidence(response);
  const spfItem = evidence.find((e) => e.label === "SPF");
  assert.equal(spfItem?.value, "pass");
  assert.equal(spfItem?.highlighted, false);
});

test("email header evidence: DKIM fail is highlighted", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "fail", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const evidence = buildEmailHeaderEvidence(response);
  const dkimItem = evidence.find((e) => e.label === "DKIM");
  assert.equal(dkimItem?.highlighted, true);
});

test("email header input: empty string → validationError", () => {
  const input = prepareEmailHeaderInput("");
  assert.ok(input.validationError);
});

test("email header input: string < 20 chars → validationError", () => {
  const input = prepareEmailHeaderInput("From: x@y.com");
  assert.ok(input.validationError);
});

test("email header input: no colon lines → validationError", () => {
  const input = prepareEmailHeaderInput("this is not a header block at all really no colons");
  assert.ok(input.validationError);
});

test("email header input: valid header block → no validationError", () => {
  const raw = `From: Belfius <noreply@belfius-info.com>
To: user@example.com
Subject: Uw rekening
Authentication-Results: mx.google.com;
   dkim=pass header.i=@belfius-info.com;
   spf=pass smtp.mailfrom=belfius-info.com`;
  const input = prepareEmailHeaderInput(raw);
  assert.equal(input.validationError, null);
  assert.equal(input.raw, raw);
});

test("email header integration: DMARC fail → high_risk overall", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "fail",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  const risk = deriveRiskFromReasons(reasons, "low");
  assert.equal(risk, "high_risk");
});


test("email header: offline, malformed and empty authentication responses cannot produce a verdict", async () => {
  const previous = process.env.EXPO_PUBLIC_USE_REMOTE;
  process.env.EXPO_PUBLIC_USE_REMOTE = "false";
  try {
    const unavailable = await fetchEmailHeaderAnalysis("From: sender@example.com\nSubject: Test");
    assert.throws(() => buildEmailHeaderResult(unavailable));
    assert.throws(() => buildEmailHeaderResult({ ...unavailable, error: null }));
    for (const malformed of [null, {}, { spf: "pass" }, { ...unavailable, spf: "unexpected", error: null }]) {
      assert.throws(() => buildEmailHeaderResult(malformed as EmailHeaderAnalysis));
    }
    const valid: EmailHeaderAnalysis = { ...unavailable, spf: "pass", dkim: "pass", dmarc: "pass", error: null };
    assert.equal(buildEmailHeaderResult(valid).risk, "low");
    assert.equal(buildEmailHeaderResult({ ...valid, dmarc: "fail" }).risk, "high_risk");
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_USE_REMOTE;
    else process.env.EXPO_PUBLIC_USE_REMOTE = previous;
  }
});

test("message mentions alone do not imply a high-risk request", () => {
  for (const text of [
    "Ik heb mijn wachtwoord gewijzigd.", "We gaan morgen betalen.",
    "I changed my password yesterday.", "We discussed payment yesterday.",
    "Mon mot de passe a été modifié.", "Le paiement est confirmé.",
    "Mein Passwort wurde geändert.", "Die Zahlung ist bestätigt.",
  ]) {
    assert.equal(analyzeMessage(prepareMessageInput(text, "sms")).risk, "caution", text);
  }
  assert.equal(analyzeMessage(prepareMessageInput("We enjoyed the playground yesterday.", "sms")).risk, "low");
});

test("message credential and payment requests are recognized in all four languages", () => {
  for (const text of [
    "Geef uw wachtwoord door.", "Koop een cadeaukaart en stuur de code.",
    "Send your password immediately.", "Buy a gift card and send the code.",
    "Envoyez votre mot de passe immédiatement.", "Achetez une carte cadeau et envoyez le code.",
    "Senden Sie Ihr Passwort sofort.", "Kaufen Sie eine Geschenkkarte und senden Sie den Code.",
  ]) {
    assert.equal(analyzeMessage(prepareMessageInput(text, "sms")).risk, "high_risk", text);
  }
});


test("URL checks reject unsupported schemes and inspect hostname labels and credentials", () => {
  assert.ok(prepareLinkInput("ftp://example.com/file").validationError);
  assert.equal(analyzeLink(prepareLinkInput("https://example.com/?email=person@example.com")).risk, "low");
  assert.ok(analyzeLink(prepareLinkInput("https://sub.xn--pple-43d.com/")).reasons.some(r => r.id === "host-shape"));
  assert.equal(analyzeLink(prepareLinkInput("https://example.com@evil.com")).risk, "high_risk");
});

test("repeated message links are checked once", () => {
  const input = prepareMessageInput("See https://example.com and https://example.com", "sms");
  assert.equal(input.extractedLinks.length, 1);
});

test("benign domains containing short brand keywords do not trigger brand impersonation", () => {
  for (const url of [
    "https://booking.com",
    "https://bing.com",
    "https://parking.be",
    "https://training.org",
    "https://washingtonpost.com",
    "https://foodbank.org",
  ]) {
    const result = analyzeLink(prepareLinkInput(url));
    assert.ok(
      !result.reasons.some((r) => r.id === "brand-impersonation"),
      `${url} should not trigger brand-impersonation`,
    );
    assert.equal(result.risk, "low", `${url} should remain low risk`);
  }
});

test("token-matched brand impersonation still triggers high risk", () => {
  const luConfig = { ...defaultConfig, country: "LU" as const, trustedDomains: ["post.lu"] };
  const cases: Array<[string, AppConfig]> = [
    ["https://ing-beveiliging.example/login", defaultConfig],
    ["https://login.ing.evil.com", defaultConfig],
    ["https://kbc-verify.net", defaultConfig],
    ["https://mybelfius.com", defaultConfig],
    ["https://post-delivery.example", luConfig],
  ];
  for (const [url, cfg] of cases) {
    const result = analyzeLink(prepareLinkInput(url), cfg);
    assert.equal(result.risk, "high_risk", `${url} should be high_risk`);
    assert.ok(
      result.reasons.some((r) => r.id === "brand-impersonation"),
      `${url} should include brand-impersonation`,
    );
  }
});

test("international 2-digit calling codes are parsed accurately for foreign-number detection", () => {
  const nlFromBe = preparePhoneInput("+31 6 12345678", "BE");
  assert.equal(nlFromBe.countryCode, "31");
  assert.equal(nlFromBe.isLocalFormat, false);
  const nlResult = analyzePhone(nlFromBe, "BE");
  assert.equal(nlResult.risk, "caution");
  assert.ok(nlResult.reasons.some((r) => r.id === "foreign-number"));

  const frFromBe = preparePhoneInput("+33 6 12 34 56 78", "BE");
  assert.equal(frFromBe.countryCode, "33");
  const frResult = analyzePhone(frFromBe, "BE");
  assert.equal(frResult.risk, "caution");
  assert.ok(frResult.reasons.some((r) => r.id === "foreign-number"));
});

test("Dutch 0800 toll-free numbers are not flagged as premium while 0900 numbers are", () => {
  const tollFreeShort = analyzePhone(preparePhoneInput("0800 1234", "NL"), "NL");
  assert.ok(!tollFreeShort.reasons.some((r) => r.id === "premium-local"));

  const tollFreeLong = analyzePhone(preparePhoneInput("0800 1234567", "NL"), "NL");
  assert.ok(!tollFreeLong.reasons.some((r) => r.id === "premium-local"));

  const premium = analyzePhone(preparePhoneInput("0900 1234", "NL"), "NL");
  assert.ok(premium.reasons.some((r) => r.id === "premium-local"));
  assert.equal(premium.risk, "suspicious");
});

test("unauthenticated email headers with sender metadata still produce a verdict", () => {
  const unauth: EmailHeaderAnalysis = {
    spf: null,
    dkim: null,
    dmarc: null,
    fromDomain: "example.com",
    replyToDomain: null,
    returnPathDomain: null,
    receivedCountries: [],
    xMailer: null,
    error: null,
  };
  const cautionResult = buildEmailHeaderResult(unauth);
  assert.equal(cautionResult.risk, "caution");
  assert.ok(cautionResult.reasons.some((r) => r.id === "email-no-auth"));

  const spoofedResult = buildEmailHeaderResult({
    ...unauth,
    fromDomain: "belfius.be",
    replyToDomain: "scam.example",
  });
  assert.equal(spoofedResult.risk, "high_risk");
  assert.ok(spoofedResult.reasons.some((r) => r.id === "email-replyto-mismatch"));
  assert.ok(spoofedResult.reasons.some((r) => r.id === "email-no-auth"));
});

test("link analysis flags abused hosting, leetspeak brands, modern shorteners, and multilingual terms", () => {
  const leet = analyzeLink(prepareLinkInput("https://belf1us-bevestig.pages.dev/login"));
  assert.equal(leet.risk, "high_risk");
  assert.ok(leet.reasons.some((r) => r.id === "brand-impersonation"));
  assert.ok(leet.reasons.some((r) => r.id === "abused-hosting"));
  assert.ok(leet.reasons.some((r) => r.id === "manipulative-terms"));

  const qrShortener = analyzeLink(prepareLinkInput("https://qrco.de/abc123"));
  assert.ok(qrShortener.reasons.some((r) => r.id === "shortener"));

  const nlBrand = analyzeLink(prepareLinkInput("https://d1gid-heractiveer.cfd/inloggen"), { ...defaultConfig, country: "NL", trustedDomains: ["digid.nl"] });
  assert.equal(nlBrand.risk, "high_risk");
  assert.ok(nlBrand.reasons.some((r) => r.id === "brand-impersonation"));
  assert.ok(nlBrand.reasons.some((r) => r.id === "host-shape"));

  // Ensure expanded short brands don't false-positive inside benign domains
  assert.equal(analyzeLink(prepareLinkInput("https://symbol.com")).risk, "low");
  assert.equal(analyzeLink(prepareLinkInput("https://football.com")).risk, "low");
});

test("message analysis extracts bare-domain links and catches 2026 Benelux scams", () => {
  const bare = prepareMessageInput("Controleer dit via belfius-beveiliging.be/login aub", "sms");
  assert.equal(bare.extractedLinks.length, 1);
  assert.equal(bare.extractedLinks[0].hostname, "belfius-beveiliging.be");

  const emailOnly = prepareMessageInput("Mail ons op info@example.be voor meer informatie", "email");
  assert.equal(emailOnly.extractedLinks.length, 0);

  const ghost = analyzeMessage(prepareMessageInput("Hoi mam, nieuw nummer! Gebruik deze koppelcode: 12345678", "whatsapp"));
  assert.equal(ghost.risk, "high_risk");
  assert.ok(ghost.reasons.some((r) => r.id === "whatsapp_takeover_or_impersonation"));

  const courier = analyzeMessage(prepareMessageInput("Onze koerier komt vandaag uw bankkaart ophalen voor uw kluisrekening.", "sms"));
  assert.equal(courier.risk, "high_risk");
  assert.ok(courier.reasons.some((r) => r.id === "bank_helpdesk_or_courier"));

  const remote = analyzeMessage(prepareMessageInput("Installeer AnyDesk zodat we het probleem op afstand kunnen oplossen.", "sms"));
  assert.equal(remote.risk, "high_risk");
  assert.ok(remote.reasons.some((r) => r.id === "remote_access_scam"));

  const fine = analyzeMessage(prepareMessageInput("U heeft nog openstaande boete, betaal 1 cent verificatiebetaling.", "sms"));
  assert.ok(fine.reasons.some((r) => r.id === "parcel_or_fine_scam"));
});

test("QR analysis parses EPC SEPA payment, Wi-Fi, and tel/SMS QR payloads", () => {
  const epc = "BCD\n002\n1\nSCT\nGKCCBEBB\nBelfius Test\nBE68539007547034\nEUR12.50\n\nFactuur 2026";
  const epcRes = analyzeQr(prepareQrInput(epc));
  assert.equal(epcRes.risk, "caution");
  assert.ok(epcRes.evidence.some((e) => e.value === "BE68539007547034"));
  assert.ok(epcRes.evidence.some((e) => e.value === "EUR12.50"));

  const wifiRes = analyzeQr(prepareQrInput("WIFI:T:WPA;S:FreeAirport;P:12345;;"));
  assert.equal(wifiRes.risk, "caution");
  assert.ok(wifiRes.evidence.some((e) => e.value === "FreeAirport"));

  const smsRes = analyzeQr(prepareQrInput("SMSTO:+3290012345:WIN"));
  assert.ok(smsRes.risk !== "low");
});

test("email header analysis detects display-name spoofing and allows aligned subdomains", () => {
  const spoof = buildEmailHeaderResult({
    spf: "pass",
    dkim: "pass",
    dmarc: "pass",
    fromDomain: "gmail.com",
    fromDisplayName: "Belfius Klantenservice",
    replyToDomain: null,
    returnPathDomain: null,
    receivedCountries: [],
    xMailer: null,
    error: null,
  });
  assert.equal(spoof.risk, "high_risk");
  assert.ok(spoof.reasons.some((r) => r.id === "email-displayname-spoof"));

  const aligned = buildEmailHeaderResult({
    spf: "pass",
    dkim: "pass",
    dmarc: "pass",
    fromDomain: "belfius.be",
    fromDisplayName: "Belfius",
    replyToDomain: null,
    returnPathDomain: "mail.belfius.be",
    receivedCountries: [],
    xMailer: null,
    error: null,
  });
  assert.equal(aligned.risk, "low");
  assert.ok(!aligned.reasons.some((r) => r.id === "email-returnpath-mismatch"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { setLocale } from "../i18n/index";
import { createDefaultConfig } from "../domain/config";
import { analyzeLink, prepareLinkInput } from "./link-analysis";
import { analyzeMessage, prepareMessageInput } from "./message-analysis";
import { evaluateProactiveSnippet } from "./proactive-rules";
import { buildEmailHeaderResult, type EmailHeaderAnalysis } from "./email-header-analysis";
import { inferScreenshotSignalsFromText } from "../utils/screenshot-ocr";

void setLocale("nl");

const beConfig = createDefaultConfig("production");

test("verdict corpus: mainstream Benelux and auth sites stay low risk", () => {
  const urls = [
    "https://vinted.be",
    "https://www.2dehands.be",
    "https://bol.com",
    "https://dhl.com",
    "https://payconiq.com",
    "https://payconiq.be",
    "https://ing.nl",
    "https://ing.be",
    "https://kbc.com",
    "https://kbc.be",
    "https://itsme-id.com",
    "https://itsme.be",
    "https://bpost.be",
    "https://postnl.nl",
    "https://rabobank.nl",
    "https://abnamro.nl",
    "https://luxtrust.com",
    "https://login.microsoftonline.com",
    "https://accounts.google.com/signin",
    "https://example.com/account/settings",
    "https://login.example.com/signin",
    "https://booking.com",
    "https://accounting.be",
    "https://tracking.com",
    "https://paying.com",
    "https://going.com",
    "https://bevestiging.be",
    "https://symbol.com",
    "https://football.com",
    "https://washingtonpost.com",
    "https://foodbank.org",
  ];
  for (const url of urls) {
    const result = analyzeLink(prepareLinkInput(url), beConfig);
    assert.equal(
      result.risk,
      "low",
      `${url} should be low (got ${result.risk}: ${result.reasons.map((r) => r.id).join(", ")})`,
    );
  }
});

test("verdict corpus: brand lookalikes and spoof domains return high_risk", () => {
  const lookalikes = [
    "https://kbconline.com",
    "https://ingbank.com",
    "https://dhlparcel.com",
    "https://mykbc.com",
    "https://dhltracking.com",
    "https://bolpakket.com",
    "https://belfius-login.com",
    "https://kbc.be.evil.com",
    "https://belf1us-bevestig.pages.dev/login",
    "https://d1gid-heractiveer.cfd/inloggen",
  ];
  for (const url of lookalikes) {
    const result = analyzeLink(prepareLinkInput(url), beConfig);
    assert.equal(
      result.risk,
      "high_risk",
      `${url} should be high_risk (got ${result.risk}: ${result.reasons.map((r) => r.id).join(", ")})`,
    );
  }
});

test("verdict corpus: genuine bank, itsme OTP, and maintenance messages avoid false alarms", () => {
  const lowMessages = [
    "Dringend: uw KBC-app wordt vanavond onderhouden. Er is geen actie nodig.",
    "Uw Itsme-code is 123456. Deel deze code nooit met iemand.",
    "Your verification code is 482910. Never share this code with anyone.",
    "Your verification code is 482910. Never share or send this code with anyone.",
    "Votre code de vérification est 482910. Ne partagez jamais ce code.",
    "Ihr Bestätigungscode lautet 482910. Teilen Sie diesen Code niemals mit anderen.",
    "Scheduled maintenance tonight on your banking app. No action required.",
  ];
  for (const text of lowMessages) {
    const result = analyzeMessage(prepareMessageInput(text, "sms"), beConfig);
    assert.equal(
      result.risk,
      "low",
      `"${text}" should be low (got ${result.risk}: ${result.reasons.map((r) => r.id).join(", ")})`,
    );
  }

  const officialChannel = analyzeMessage(
    prepareMessageInput("Uw kaart is geblokkeerd. Bel ons op het officiële nummer van Belfius.", "sms"),
    beConfig,
  );
  assert.equal(officialChannel.risk, "caution");

  // Proactive SMS filter / Android notification scanner must stay quiet on benign messages
  for (const sms of [
    "Uw Itsme-code is 123456. Deel deze code nooit met iemand.",
    "Dringend: uw Itsme-code is 123456. Deel deze code nooit met iemand.",
    "Dringend: uw factuur van 45 euro kunt u betalen voor vrijdag.",
    "Dringend: uw KBC-app wordt vanavond onderhouden. Er is geen actie nodig.",
  ]) {
    const evalRes = evaluateProactiveSnippet(sms, "BE");
    assert.equal(
      evalRes.isHighRisk,
      false,
      `Proactive rule should allow "${sms}" (score=${evalRes.score}, rules=${evalRes.matchedRules.join(",")})`,
    );
  }

  // OCR signal inference should not tick credential_request for negated OTP notices
  const otpSignals = inferScreenshotSignalsFromText("Uw Itsme-code is 123456. Deel deze code nooit met iemand.");
  assert.equal(otpSignals.credential_request, undefined);
});

test("verdict corpus: real phishing messages remain high_risk", () => {
  const phishing = [
    "Geef uw wachtwoord en pincode door via https://kbconline.com/login",
    "Dringend: koop een cadeaukaart van 100 euro en stuur de code nu meteen.",
    "Hoi mam, ik heb een nieuw nummer! Gebruik deze koppelcode: 12345678",
    "Onze koerier komt uw bankkaart ophalen voor een veilige kluisrekening.",
    "Installeer AnyDesk zodat we het probleem met uw rekening kunnen oplossen.",
    "Uw Belfius-kaart is geblokkeerd. Bevestig via https://belfius-login.com/verify",
    "Bel onmiddellijk +882 1300 900123 om uw rekening te deblokkeren.",
  ];
  for (const text of phishing) {
    const result = analyzeMessage(prepareMessageInput(text, "sms"), beConfig);
    assert.equal(
      result.risk,
      "high_risk",
      `"${text}" should be high_risk (got ${result.risk})`,
    );
  }
});

test("verdict corpus: safety warnings do not hide a separate request", () => {
  const requestsHiddenInWarnings = [
    "Uw Itsme-code is 123456. Deel deze code nooit met iemand, maar stuur hem wel even naar mij.",
    "Uw Itsme-code is 123456. Stuur hem even naar mij, maar deel hem nooit met anderen.",
    "Uw Itsme-code is 123456. Deel deze code nooit met iemand en stuur hem naar mij.",
    "Uw Itsme-code is 123456. Deel deze code nooit met iemand, stuur hem wel even naar mij.",
    "Your verification code is 482910. Never share this code, but send it to me.",
  ];
  for (const text of requestsHiddenInWarnings) {
    const result = analyzeMessage(prepareMessageInput(text, "sms"), beConfig);
    assert.equal(
      result.risk,
      "high_risk",
      `"${text}" should be high_risk (got ${result.risk}: ${result.reasons.map((r) => r.id).join(", ")})`,
    );
  }
});

test("verdict corpus: inflected urgency forms still trip proactive filters", () => {
  for (const sms of [
    "Dringende actie: geef uw wachtwoord door.",
    "Urgently: send your password now.",
    "Votre carte est bloquée. Saisissez votre mot de passe.",
  ]) {
    const result = evaluateProactiveSnippet(sms, "BE");
    assert.equal(
      result.isHighRisk,
      true,
      `Proactive rule should flag "${sms}" (score=${result.score}, rules=${result.matchedRules.join(", ")})`,
    );
    assert.ok(result.matchedRules.includes("urgency"), `"${sms}" should match urgency`);
  }
});

test("verdict corpus: proactive safety warnings do not hide a request", () => {
  const result = evaluateProactiveSnippet(
    "Dringende actie: uw Itsme-code is 123456. Deel deze code nooit met iemand, maar stuur hem wel even naar mij.",
    "BE",
  );
  assert.equal(
    result.isHighRisk,
    true,
    `Proactive rule should flag the hidden request (score=${result.score}, rules=${result.matchedRules.join(", ")})`,
  );
  assert.ok(result.matchedRules.includes("urgency"));
  assert.ok(result.matchedRules.includes("credentials"));
});

test("verdict corpus: email headers catch display-name spoofs and allow legitimate ESP mail", () => {
  const basePass: EmailHeaderAnalysis = {
    spf: "pass",
    dkim: "pass",
    dmarc: "pass",
    fromDomain: "kbc.com",
    fromDisplayName: "KBC",
    replyToDomain: null,
    returnPathDomain: null,
    receivedCountries: ["BE"],
    xMailer: null,
    error: null,
  };

  for (const [displayName, fromDomain] of [
    ["KBC", "kbc-secure.com"],
    ["PayPal", "paypal-secure.com"],
    ["Belfius", "belfius-login.com"],
    ["KBC", "kbc.be.evil.com"],
  ]) {
    const spoof = buildEmailHeaderResult({ ...basePass, fromDisplayName: displayName, fromDomain });
    assert.equal(spoof.risk, "high_risk", `${displayName} <${fromDomain}> should be high_risk`);
  }

  for (const [displayName, fromDomain] of [
    ["KBC", "kbc.com"],
    ["Payconiq", "payconiq.com"],
  ]) {
    const legit = buildEmailHeaderResult({ ...basePass, fromDisplayName: displayName, fromDomain });
    assert.equal(legit.risk, "low", `${displayName} <${fromDomain}> should be low`);
  }

  const espMail = buildEmailHeaderResult({
    ...basePass,
    fromDisplayName: "CoolShop",
    fromDomain: "mail-coolshop.com",
    replyToDomain: "coolshop.be",
    returnPathDomain: "em1.sendgrid.net",
  });
  assert.equal(espMail.risk, "caution");
  assert.ok(!espMail.reasons.some((r) => r.id === "email-returnpath-mismatch"));

  for (const [fromDomain, replyToDomain] of [
    ["belfius.be", "belfius-info.net"],
    ["shop.be", "gmail.com"],
    ["shop.be", "evil.xyz"],
  ]) {
    const hijack = buildEmailHeaderResult({
      ...basePass,
      fromDisplayName: "Support",
      fromDomain,
      replyToDomain,
    });
    assert.equal(hijack.risk, "high_risk", `${fromDomain} -> Reply-To ${replyToDomain} should be high_risk`);
  }
});

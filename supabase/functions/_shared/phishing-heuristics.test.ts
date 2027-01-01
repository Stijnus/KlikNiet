import test from "node:test";
import assert from "node:assert/strict";
import { parseEmailHeaders, extractInboxTokenFromAddress, splitRawEmail } from "./email-parser";
import { analyzeTextPhishing, formatWhatsAppVerdictReply } from "./phishing-heuristics";

test("splitRawEmail and parseEmailHeaders extract auth results and recipient tokens", () => {
  const { headers, body } = splitRawEmail(
    "From: Belfius <fake@evil.xyz>\r\nReply-To: drop@evil.top\r\nAuthentication-Results: mx.be; spf=fail; dmarc=fail\r\n\r\nGeef uw pincode door.",
  );
  const parsed = parseEmailHeaders(headers);
  assert.equal(parsed.spf, "fail");
  assert.equal(parsed.dmarc, "fail");
  assert.equal(parsed.fromDomain, "evil.xyz");
  assert.equal(parsed.replyToDomain, "evil.top");
  assert.equal(body, "Geef uw pincode door.");
  assert.equal(extractInboxTokenFromAddress("scan+Abcdef1234567890xyz@klikniet.be"), "Abcdef1234567890xyz");
  assert.equal(extractInboxTokenFromAddress("check@klikniet.be"), null);
});

test("analyzeTextPhishing detects WhatsApp impersonation scam as high_risk", () => {
  const result = analyzeTextPhishing(
    "Hoi mam, ik heb een nieuw nummer! Kan je dringend 1200 euro overschrijven?",
    "message",
  );
  assert.equal(result.risk, "high_risk");
  const reply = formatWhatsAppVerdictReply(result, "nl");
  assert.match(reply, /Card Stop/);
  assert.match(reply, /KlikNiet/);
});

test("analyzeTextPhishing detects benign message as low risk", () => {
  const result = analyzeTextPhishing("Dag Jan, spreken we vrijdag af voor koffie?", "message");
  assert.equal(result.risk, "low");
});

test("analyzeTextPhishing avoids 'ing' substring false positives and catches angle-bracket URLs", () => {
  const booking = analyzeTextPhishing("Bekijk je reservatie op https://www.booking.com/hotels", "message");
  assert.equal(booking.risk, "low");
  assert.ok(!booking.reasons.some((r) => r.id === "brand_spoof_url"));

  const bracketed = analyzeTextPhishing("Klik op <https://belfius-login.xyz> om te bevestigen", "message");
  assert.equal(bracketed.risk, "high_risk");
  assert.ok(bracketed.reasons.some((r) => r.id === "suspicious_tld"));

  const trustedBrand = analyzeTextPhishing("Info van Belfius: https://www.belfius.be/info", "message");
  assert.ok(!trustedBrand.reasons.some((r) => r.id === "brand_impersonation"));
});

test("parseEmailHeaders handles folded headers, spoofed display angle brackets, and RFC 8601 auth comments", () => {
  const raw = [
    'From: "Belfius <support@belfius.be>"',
    " <scam@evil.xyz>",
    "Authentication-Results: mx.be; spf=fail (smtp.mailfrom=evil.xyz); dmarc=fail(p=reject)",
    "Received: from origin.bad ([185.220.101.9]) by mx.internal (198.51.100.1)",
  ].join("\n");
  const parsed = parseEmailHeaders(raw);
  assert.equal(parsed.fromDomain, "evil.xyz");
  assert.equal(parsed.spf, "fail");
  assert.equal(parsed.dmarc, "fail");
  assert.deepEqual(parsed.receivedIps, ["185.220.101.9"]);
});

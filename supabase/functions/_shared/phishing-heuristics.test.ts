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

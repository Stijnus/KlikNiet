import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyScanInput,
  extractPhoneNumbers,
  inferMessageSource,
  splitRawEml,
} from "./input-classifier";

test("classifyScanInput detects links and bare domains", () => {
  assert.deepEqual(classifyScanInput("https://bpost-veilig.xyz/betaal"), {
    kind: "link",
    value: "https://bpost-veilig.xyz/betaal",
  });
  assert.deepEqual(classifyScanInput("www.belfius.be"), {
    kind: "link",
    value: "www.belfius.be",
  });
  assert.deepEqual(classifyScanInput("kbc.be/veilig"), {
    kind: "link",
    value: "kbc.be/veilig",
  });
});

test("classifyScanInput detects Benelux and international phone numbers", () => {
  assert.deepEqual(classifyScanInput("+32 470 12 34 56"), {
    kind: "phone",
    value: "+32 470 12 34 56",
  });
  assert.deepEqual(classifyScanInput("0900 12 345"), {
    kind: "phone",
    value: "0900 12 345",
  });
});

test("classifyScanInput detects raw email headers", () => {
  const headers = [
    "From: Belfius <fake@scam.xyz>",
    "Authentication-Results: mx.example.com; spf=fail; dmarc=fail",
    "Reply-To: hacker@evil.top",
  ].join("\n");
  assert.equal(classifyScanInput(headers).kind, "email-header");
});

test("classifyScanInput splits full .eml messages into headers and body", () => {
  const eml = [
    "From: KBC <alert@fake-kbc.xyz>",
    "Subject: Dringend: kaart geblokkeerd",
    "Authentication-Results: mx.example.com; spf=fail; dmarc=fail",
    "",
    "Klik hier om je pincode te bevestigen: https://fake-kbc.xyz",
  ].join("\n");
  const result = classifyScanInput(eml);
  assert.equal(result.kind, "eml");
  if (result.kind === "eml") {
    assert.equal(result.subject, "Dringend: kaart geblokkeerd");
    assert.equal(result.from, "KBC <alert@fake-kbc.xyz>");
    assert.match(result.body, /pincode/);
    assert.match(result.headers, /spf=fail/);
  }
  assert.equal(splitRawEml("No headers here\n\nJust body"), null);
});

test("classifyScanInput parses WhatsApp chat exports", () => {
  const waExport = [
    "[12/05/2026, 14:22] +32 470 99 88 77: Hoi mam, ik heb een nieuw nummer",
    "[12/05/2026, 14:23] +32 470 99 88 77: Kan je dringend 1200 euro overschrijven?",
  ].join("\n");
  const result = classifyScanInput(waExport);
  assert.equal(result.kind, "whatsapp-export");
  if (result.kind === "whatsapp-export") {
    assert.equal(result.messages.length, 2);
    assert.match(result.combinedBody, /nieuw nummer/);
    assert.match(result.combinedBody, /overschrijven/);
  }
});

test("classifyScanInput infers message source for WhatsApp, email, and SMS", () => {
  assert.equal(inferMessageSource("Hoi mam, mijn telefoon is stuk, nieuw nummer!"), "whatsapp");
  assert.equal(inferMessageSource("Onderwerp: Uw pakket\nGeachte klant,\nMet vriendelijke groeten"), "email");
  assert.equal(inferMessageSource("Uw pakket is onderweg. Bevestig uw adres."), "sms");

  const classified = classifyScanInput("Hoi mam, ik heb een nieuw nummer en moet betalen");
  assert.equal(classified.kind, "message");
  if (classified.kind === "message") {
    assert.equal(classified.suggestedSource, "whatsapp");
  }
});

test("extractPhoneNumbers finds Benelux/international numbers in messages", () => {
  const phones = extractPhoneNumbers(
    "Bel ons onmiddellijk op +32 470 12 34 56 of 0900 12 345 voor 2026-12-31.",
  );
  assert.ok(phones.some((p) => p.includes("470")));
  assert.ok(phones.some((p) => p.includes("0900")));
  assert.ok(!phones.some((p) => p.includes("2026")));
});

test("classifyScanInput handles Gmail-style Delivered-To .eml and WhatsApp iOS LRM/system headers", () => {
  const gmailEml = [
    "Delivered-To: victim@gmail.com",
    "X-Received: by 2002:a05:6000:1:: with SMTP",
    "Authentication-Results: mx.google.com; spf=fail; dmarc=fail",
    "From: Belfius <a@evil.xyz>",
    "Subject: Urgent",
    "",
    "Click https://evil.xyz",
  ].join("\n");
  assert.equal(classifyScanInput(gmailEml).kind, "eml");

  const waWithSystem = [
    "\u200E[12/05/2026, 14:20:00] Berichten en oproepen zijn end-to-end versleuteld.",
    "\u200E[12/05/2026, 14:22:01] Mam: Hoi mam",
    "\u200E[12/05/2026, 14:23:05] Mam: Nieuw nummer",
  ].join("\n");
  const waResult = classifyScanInput(waWithSystem);
  assert.equal(waResult.kind, "whatsapp-export");
});

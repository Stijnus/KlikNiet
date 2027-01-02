import test from "node:test";
import assert from "node:assert/strict";
import { inferScreenshotSignalsFromText, extractTextFromImageUri } from "./screenshot-ocr";

test("inferScreenshotSignalsFromText maps OCR phishing cues onto checklist signals", () => {
  const signals = inferScreenshotSignalsFromText(
    "DRINGEND Belfius: uw kaart is geblokkeerd. Bevestig uw pincode en betaal via https://bit.ly/reset",
  );
  assert.equal(signals.security_urgency, true);
  assert.equal(signals.spoofed_branding, true);
  assert.equal(signals.credential_request, true);
  assert.equal(signals.payment_request, true);
  assert.equal(signals.short_link_or_qr, true);
});

test("inferScreenshotSignalsFromText marks WhatsApp impersonation cues as unknown sender", () => {
  const signals = inferScreenshotSignalsFromText("Hoi mam, ik heb een nieuw nummer! Mijn telefoon is stuk.");
  assert.equal(signals.unknown_sender, true);
  assert.equal(signals.credential_request, undefined);
});

test("inferScreenshotSignalsFromText does not let safety warnings hide a request", () => {
  const benign = inferScreenshotSignalsFromText(
    "Uw Itsme-code is 123456. Deel deze code nooit met iemand.",
  );
  assert.equal(benign.credential_request, undefined);

  const hiddenRequest = inferScreenshotSignalsFromText(
    "Uw Itsme-code is 123456. Deel deze code nooit met iemand, maar stuur hem wel even naar mij.",
  );
  assert.equal(hiddenRequest.credential_request, true);
});

test("extractTextFromImageUri returns null gracefully without native module", async () => {
  assert.equal(await extractTextFromImageUri(""), null);
  assert.equal(await extractTextFromImageUri("file:///tmp/test.png"), null);
});

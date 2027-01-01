import test from "node:test";
import assert from "node:assert/strict";
import { getInitials } from "./profile-helpers";
import { defaultProfile, type UserProfile } from "../domain/profile";
import { buildFamilyChecklistShareText, FAMILY_RULE_KEYS } from "./family-safety";

test("getInitials: two words produces two uppercase letters", () => {
  assert.equal(getInitials("Jan Peeters"), "JP");
});

test("getInitials: single word produces one letter", () => {
  assert.equal(getInitials("Jan"), "J");
});

test("getInitials: more than two words uses only first two", () => {
  assert.equal(getInitials("Jan Peeters Luc"), "JP");
});

test("getInitials: empty string returns empty string", () => {
  assert.equal(getInitials(""), "");
});

test("getInitials: whitespace-only string returns empty string", () => {
  assert.equal(getInitials("   "), "");
});

test("getInitials: lowercase input returns uppercase initials", () => {
  assert.equal(getInitials("jan peeters"), "JP");
});

test("defaultProfile: includes emergency card and family codeword defaults", () => {
  assert.equal(defaultProfile.bankName, "");
  assert.equal(defaultProfile.bankPhone, "");
  assert.equal(defaultProfile.trustedContactName, "");
  assert.equal(defaultProfile.trustedContactPhone, "");
  assert.equal(defaultProfile.familyCodeword, "");

  // Backwards-compatible merge of legacy saved profiles missing new keys
  const legacy: Partial<UserProfile> = { name: "An", email: "an@example.be", phone: "", avatarUri: null };
  const merged: UserProfile = { ...defaultProfile, ...legacy };
  assert.equal(merged.name, "An");
  assert.equal(merged.bankName, "");
  assert.equal(merged.familyCodeword, "");
});

test("buildFamilyChecklistShareText: includes all 5 rules and never leaks codeword", () => {
  const text = buildFamilyChecklistShareText();
  assert.equal(FAMILY_RULE_KEYS.length, 5);
  for (let i = 1; i <= 5; i += 1) {
    assert.ok(text.includes(`${i}. `), `missing rule ${i}`);
  }
  assert.doesNotMatch(text, /blauwe-fiets-7|super-secret/i);
});

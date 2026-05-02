import test from "node:test";
import assert from "node:assert/strict";

import {
  countryCodes,
  detectCountryFromRegion,
  getCountryProfile,
  isCountryCode,
} from "./country";

test("countryCodes contains the Benelux launch countries", () => {
  assert.deepEqual(countryCodes, ["BE", "NL", "LU"]);
});

test("isCountryCode validates only supported Benelux countries", () => {
  assert.equal(isCountryCode("BE"), true);
  assert.equal(isCountryCode("NL"), true);
  assert.equal(isCountryCode("LU"), true);
  assert.equal(isCountryCode("DE"), false);
  assert.equal(isCountryCode(null), false);
});

test("detectCountryFromRegion maps BE/NL/LU and falls back to Belgium", () => {
  assert.equal(detectCountryFromRegion("BE"), "BE");
  assert.equal(detectCountryFromRegion("nl"), "NL");
  assert.equal(detectCountryFromRegion("Lu"), "LU");
  assert.equal(detectCountryFromRegion("US"), "BE");
  assert.equal(detectCountryFromRegion(null), "BE");
});

test("country profiles expose localized labels, trusted domains, brands, and phone defaults", () => {
  const be = getCountryProfile("BE");
  const nl = getCountryProfile("NL");
  const lu = getCountryProfile("LU");

  assert.equal(be.labelKey, "country.BE");
  assert.equal(nl.labelKey, "country.NL");
  assert.equal(lu.labelKey, "country.LU");
  assert.ok(be.trustedDomains.includes("kbc.be"));
  assert.ok(nl.trustedDomains.includes("digid.nl"));
  assert.ok(lu.trustedDomains.includes("guichet.public.lu"));
  assert.ok(nl.brandKeywords.includes("digid"));
  assert.ok(lu.brandKeywords.includes("luxtrust"));
  assert.equal(be.phone.countryCode, "32");
  assert.equal(nl.phone.countryCode, "31");
  assert.equal(lu.phone.countryCode, "352");
});

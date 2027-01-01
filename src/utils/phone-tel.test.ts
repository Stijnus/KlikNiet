import test from "node:test";
import assert from "node:assert/strict";
import { toTelHref } from "./phone-tel";

test("toTelHref: formats Belgian local number with spaces", () => {
  assert.equal(toTelHref("016 432 000"), "tel:016432000");
});

test("toTelHref: preserves leading + for international numbers", () => {
  assert.equal(toTelHref("+32 472 12 34 56"), "tel:+32472123456");
});

test("toTelHref: strips dashes, dots, and parentheses", () => {
  assert.equal(toTelHref("(+352) 49-10.10"), "tel:+352491010");
});

test("toTelHref: strips European (0) trunk prefix after country code", () => {
  assert.equal(toTelHref("+32 (0)2 222 46 00"), "tel:+3222224600");
  assert.equal(toTelHref("0031 (0)6 12345678"), "tel:0031612345678");
});

test("toTelHref: accepts short emergency numbers with >= 3 digits", () => {
  assert.equal(toTelHref("101"), "tel:101");
  assert.equal(toTelHref("112"), "tel:112");
});

test("toTelHref: rejects empty, whitespace, or too-short values", () => {
  assert.equal(toTelHref(""), null);
  assert.equal(toTelHref("   "), null);
  assert.equal(toTelHref("12"), null);
  assert.equal(toTelHref("abc"), null);
});

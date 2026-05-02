import test from "node:test";
import assert from "node:assert/strict";
import { getInitials } from "./profile-helpers";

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

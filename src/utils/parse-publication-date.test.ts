import test from "node:test";
import assert from "node:assert/strict";

import { parsePublicationDate } from "./parse-publication-date";

test("publication dates parse ISO, RFC and Belgian Federal Police formats", () => {
  assert.equal(parsePublicationDate("2026-10-20T09:30:00+02:00"), "2026-10-20T07:30:00.000Z");
  assert.equal(parsePublicationDate("Wed, 21 Oct 2026 10:00:00 GMT"), "2026-10-21T10:00:00.000Z");
  // Belgian winter time is UTC+1, summer time is UTC+2.
  assert.equal(parsePublicationDate("Di 29.12.2026 - 14:00"), "2026-12-29T13:00:00.000Z");
  assert.equal(parsePublicationDate("Di 29.06.2026 - 14:00"), "2026-06-29T12:00:00.000Z");
  assert.equal(parsePublicationDate("29/12/2026"), "2026-12-29T00:00:00.000Z");
});

test("invalid or empty publication dates are rejected without inventing a date", () => {
  assert.equal(parsePublicationDate(""), "");
  assert.equal(parsePublicationDate(null), "");
  assert.equal(parsePublicationDate("not-a-date"), "");
  assert.equal(parsePublicationDate("99/99/2026"), "");
});

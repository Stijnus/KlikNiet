import test from "node:test";
import assert from "node:assert/strict";

import { resolveSurfaceSpacing } from "./Surface";

test("Surface resolves token gaps for its content wrapper", () => {
  assert.equal(resolveSurfaceSpacing("md"), 16);
  assert.equal(resolveSurfaceSpacing(10), 10);
  assert.equal(resolveSurfaceSpacing(undefined), undefined);
});

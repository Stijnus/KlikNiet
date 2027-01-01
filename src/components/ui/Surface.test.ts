import test from "node:test";
import assert from "node:assert/strict";

import { resolveSurfaceSpacing, spacing } from "../../theme/tokens";

test("Surface resolves token gaps for its content wrapper", () => {
  assert.equal(resolveSurfaceSpacing("md"), spacing.md);
  assert.equal(resolveSurfaceSpacing(10), 10);
  assert.equal(resolveSurfaceSpacing(undefined), undefined);
});

import test from "node:test";
import assert from "node:assert/strict";
import { redirectSystemPath } from "../../app/+native-intent";

for (const initial of [true, false]) {
  test(`share navigation has one owner on ${initial ? "cold" : "warm"} launch`, () => {
    for (const params of [
      "url=https%3A%2F%2Fexample.com",
      "text=Hello",
      "text=https%3A%2F%2Fexample.com",
      "imageUri=content%3A%2F%2Fmedia%2Fimages%2F1",
      "uri=content%3A%2F%2Fmedia%2Fimages%2F1",
      "url=first&url=second",
      "text=first&text=second",
      "imageUri=first&imageUri=second",
      "uri=first&uri=second",
    ]) {
      assert.equal(redirectSystemPath({ path: `klikniet://share?${params}&shareId=1`, initial }), "");
    }
  });

  test(`ordinary routes pass through on ${initial ? "cold" : "warm"} launch`, () => {
    for (const path of ["/", "/settings", "klikniet://settings", "klikniet://history", "klikniet://link-check?url=https%3A%2F%2Fexample.com", "https://example.com/share", "klikniet://shared"]) {
      assert.equal(redirectSystemPath({ path, initial }), path);
    }
  });
}

test("malformed system paths never throw", () => {
  for (const path of ["", "klikniet://[invalid", "%invalid"]) {
    assert.equal(redirectSystemPath({ path, initial: false }), path);
  }
});

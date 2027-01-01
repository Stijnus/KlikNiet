import test from "node:test";
import assert from "node:assert/strict";
import {
  getNotificationScannerStatus,
  openNotificationScannerSettings,
  setNotificationScannerOptIn,
} from "./proactive-protection";

test("proactive-protection degrades gracefully outside Android native builds", async () => {
  const status = await getNotificationScannerStatus();
  assert.deepEqual(status, {
    supported: false,
    optIn: false,
    systemPermissionGranted: false,
  });
  assert.equal(await setNotificationScannerOptIn(true), false);
  assert.equal(await openNotificationScannerSettings(), false);
});

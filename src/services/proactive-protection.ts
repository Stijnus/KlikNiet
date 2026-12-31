export interface NotificationScannerStatus {
  supported: boolean;
  optIn: boolean;
  systemPermissionGranted: boolean;
}

interface NativeNotificationScannerModule {
  getStatus?: () => Promise<NotificationScannerStatus>;
  setOptIn?: (enabled: boolean) => Promise<void>;
  openNotificationListenerSettings?: () => Promise<void>;
}

const UNSUPPORTED_STATUS: NotificationScannerStatus = {
  supported: false,
  optIn: false,
  systemPermissionGranted: false,
};

function getNativeModule(): NativeNotificationScannerModule | null {
  try {
    const { NativeModules, Platform } = require("react-native") as {
      NativeModules?: { KlikNietNotificationScanner?: NativeNotificationScannerModule };
      Platform?: { OS?: string };
    };
    if (Platform?.OS !== "android") return null;
    return NativeModules?.KlikNietNotificationScanner ?? null;
  } catch {
    return null;
  }
}

export async function getNotificationScannerStatus(): Promise<NotificationScannerStatus> {
  const mod = getNativeModule();
  if (!mod || typeof mod.getStatus !== "function") {
    return UNSUPPORTED_STATUS;
  }
  try {
    return await mod.getStatus();
  } catch {
    return UNSUPPORTED_STATUS;
  }
}

export async function setNotificationScannerOptIn(enabled: boolean): Promise<boolean> {
  const mod = getNativeModule();
  if (!mod || typeof mod.setOptIn !== "function") {
    return false;
  }
  try {
    await mod.setOptIn(enabled);
    return true;
  } catch {
    return false;
  }
}

export async function openNotificationScannerSettings(): Promise<boolean> {
  const mod = getNativeModule();
  if (!mod || typeof mod.openNotificationListenerSettings !== "function") {
    return false;
  }
  try {
    await mod.openNotificationListenerSettings();
    return true;
  } catch {
    return false;
  }
}

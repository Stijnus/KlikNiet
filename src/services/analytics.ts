import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ScanKind } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";

const INSTALL_ID_KEY = "klikniet_install_id";
const OPT_OUT_KEY = "klikniet_analytics_opt_out";

let cachedInstallId: string | null = null;
let cachedOptOut: boolean | null = null;

export async function getInstallId(): Promise<string> {
  if (cachedInstallId) return cachedInstallId;
  let id = await AsyncStorage.getItem(INSTALL_ID_KEY);
  if (!id) {
    id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem(INSTALL_ID_KEY, id);
  }
  cachedInstallId = id;
  return id;
}

export async function isOptedOut(): Promise<boolean> {
  if (cachedOptOut !== null) return cachedOptOut;
  const val = await AsyncStorage.getItem(OPT_OUT_KEY);
  cachedOptOut = val === "true";
  return cachedOptOut;
}

export async function setOptOut(optOut: boolean): Promise<void> {
  cachedOptOut = optOut;
  await AsyncStorage.setItem(OPT_OUT_KEY, optOut ? "true" : "false");
}

type AnalyticsEvent =
  | { event: "scan_started"; kind: ScanKind }
  | { event: "scan_completed"; kind: ScanKind; risk: RiskLevel }
  | { event: "scan_failed"; kind: ScanKind; error: string }
  | { event: "permission_denied"; kind: ScanKind }
  | { event: "backend_unavailable"; provider: string }
  | { event: "result_screen_reached"; kind: ScanKind; risk: RiskLevel }
  | { event: "report_submitted"; kind: ScanKind };

export async function trackEvent(event: AnalyticsEvent): Promise<void> {
  if (await isOptedOut()) return;

  const installId = await getInstallId();
  const payload = {
    install_id: installId,
    app_version: String(Constants.expoConfig?.version ?? "1.0.0"),
    timestamp: new Date().toISOString(),
    ...event,
  };

  // Fire-and-forget: never block UX
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return;

  try {
    await fetch(`${supabaseUrl}/functions/v1/analytics`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // silently ignore — analytics is non-critical
  }
}

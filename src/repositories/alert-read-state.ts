import AsyncStorage from "@react-native-async-storage/async-storage";
import type { CountryCode } from "../domain/country";
import type { AlertItem } from "../domain/scan";

const LAST_SEEN_PREFIX = "@klikniet/alerts-last-seen/";

export async function getAlertsLastSeen(country: CountryCode): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`${LAST_SEEN_PREFIX}${country}`);
  } catch {
    return null;
  }
}

export async function markAlertsSeen(country: CountryCode, latestIso?: string): Promise<void> {
  const timestamp = latestIso && !Number.isNaN(Date.parse(latestIso))
    ? latestIso
    : new Date().toISOString();
  try {
    await AsyncStorage.setItem(`${LAST_SEEN_PREFIX}${country}`, timestamp);
  } catch {
    // Non-fatal
  }
}

export function countUnreadAlerts(alerts: AlertItem[], lastSeenIso: string | null): number {
  const live = alerts.filter((alert) => !alert.evergreen);
  if (live.length === 0) return 0;
  if (!lastSeenIso) return live.length;
  const cutoff = Date.parse(lastSeenIso);
  if (Number.isNaN(cutoff)) return live.length;
  return live.filter((alert) => {
    const published = Date.parse(alert.createdAt);
    return !Number.isNaN(published) && published > cutoff;
  }).length;
}

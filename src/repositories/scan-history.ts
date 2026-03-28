import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ScanResult } from "../domain/scan";

const HISTORY_KEY = "@klikniet/scan-history";
const MAX_RECORDS = 50;

export async function getScanHistory(): Promise<ScanResult[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ScanResult[];
  } catch {
    return [];
  }
}

export async function addScanResult(result: ScanResult): Promise<void> {
  try {
    const existing = await getScanHistory();
    const updated = [result, ...existing].slice(0, MAX_RECORDS);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Storage errors are non-fatal — silently ignore
  }
}

export async function clearScanHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    // Storage errors are non-fatal — silently ignore
  }
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ScanResult } from "../domain/scan";

const HISTORY_KEY = "@klikniet/scan-history";
const MAX_RECORDS = 50;

let writeQueue: Promise<void> = Promise.resolve();

function enqueueWrite(task: () => Promise<void>): Promise<void> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

export async function getScanHistory(): Promise<ScanResult[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScanResult[]) : [];
  } catch {
    return [];
  }
}

export function addScanResults(results: ScanResult[]): Promise<void> {
  if (results.length === 0) return Promise.resolve();
  return enqueueWrite(async () => {
    try {
      const existing = await getScanHistory();
      const updated = [...results, ...existing].slice(0, MAX_RECORDS);
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    } catch {
      // Storage errors are non-fatal — silently ignore
    }
  });
}

export function addScanResult(result: ScanResult): Promise<void> {
  return addScanResults([result]);
}

export function clearScanHistory(): Promise<void> {
  return enqueueWrite(async () => {
    try {
      await AsyncStorage.removeItem(HISTORY_KEY);
    } catch {
      // Storage errors are non-fatal — silently ignore
    }
  });
}

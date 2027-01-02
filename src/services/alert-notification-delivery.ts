import AsyncStorage from "@react-native-async-storage/async-storage";

const CHECK_CURSOR_KEY = "@klikniet/notifications/check-cursor";

export async function getAlertCheckCursor(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(CHECK_CURSOR_KEY);
  } catch {
    return null;
  }
}

export async function setAlertCheckCursor(iso: string): Promise<void> {
  try {
    await AsyncStorage.setItem(CHECK_CURSOR_KEY, iso);
  } catch {
    // A failed cursor write only risks a repeated notification check later.
  }
}

export async function resetAlertCheckCursor(): Promise<void> {
  await setAlertCheckCursor(new Date().toISOString());
}

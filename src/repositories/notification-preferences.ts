import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CountryCode } from "../domain/country";
import {
  createDefaultNotificationPreferences,
  normalizeNotificationPreferences,
  type NotificationPreferences,
} from "../domain/notifications";

const STORAGE_KEY = "@klikniet/notification-preferences";

type PreferencesStorage = Pick<typeof AsyncStorage, "getItem" | "setItem">;

export class NotificationPreferencesRepository {
  constructor(private readonly storage: PreferencesStorage = AsyncStorage) {}

  async load(defaultCountry: CountryCode = "BE"): Promise<NotificationPreferences> {
    try {
      const raw = await this.storage.getItem(STORAGE_KEY);
      if (raw) {
        return normalizeNotificationPreferences(JSON.parse(raw), defaultCountry);
      }
    } catch {
      // Fall through to safe defaults when storage is unreadable.
    }
    return createDefaultNotificationPreferences(defaultCountry);
  }

  async save(preferences: NotificationPreferences): Promise<void> {
    const normalized = normalizeNotificationPreferences(preferences);
    await this.storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  }
}

export const notificationPreferencesRepo = new NotificationPreferencesRepository();

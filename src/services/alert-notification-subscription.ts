import type { NotificationPreferences } from "../domain/notifications";
import type { SupportedLocale } from "../i18n/types";
import { getNotificationKeywords } from "./alert-notification-matching";

export type AlertSubscriptionPlatform = "ios" | "android";

export type AlertSubscriptionPayload = {
  action: "subscribe";
  token: string;
  platform: AlertSubscriptionPlatform;
  locale: SupportedLocale;
  preferences: {
    enabled: boolean;
    regions: NotificationPreferences["regions"];
    topics: NotificationPreferences["topics"];
    importance: NotificationPreferences["importance"];
    keywords: string[];
  };
};

export function buildAlertSubscriptionPayload(
  preferences: NotificationPreferences,
  token: string,
  platform: AlertSubscriptionPlatform,
  locale: SupportedLocale,
): AlertSubscriptionPayload {
  return {
    action: "subscribe",
    token,
    platform,
    locale,
    preferences: {
      enabled: preferences.enabled,
      regions: preferences.regions,
      topics: preferences.topics,
      importance: preferences.importance,
      keywords: getNotificationKeywords(preferences),
    },
  };
}

import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";

import { useLocale } from "../i18n/index";
import { alertRepo } from "../repositories/alerts";
import { selectAlertsToNotify } from "../services/alert-notification-matching";
import {
  getAlertCheckCursor,
  setAlertCheckCursor,
} from "../services/alert-notification-delivery";
import {
  configureNotificationHandling,
  isPushRegistered,
  presentAlertNotification,
} from "../services/push-notifications";
import { useNotificationPreferences } from "../state/NotificationPreferencesContext";

const CHECK_INTERVAL_MS = 5 * 60_000;

function notificationTarget(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const url = (data as Record<string, unknown>).url;
  return typeof url === "string" ? url : null;
}

export function NotificationRuntime({ navigationReady }: { navigationReady: boolean }) {
  const locale = useLocale();
  const { preferences, hydrated } = useNotificationPreferences();
  const checking = useRef(false);

  useEffect(() => {
    configureNotificationHandling();
    if (Platform.OS === "web" || !navigationReady) return;

    const openNotification = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const target = notificationTarget(response.notification.request.content.data);
      if (target === "/alerts") {
        router.navigate("/alerts");
      }
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(openNotification);
    let active = true;
    void Notifications.getLastNotificationResponseAsync()
      .then(async (response) => {
        if (!active || !response) return;
        openNotification(response);
        await Notifications.clearLastNotificationResponseAsync().catch(() => {});
      })
      .catch(() => {});

    return () => {
      active = false;
      subscription.remove();
    };
  }, [navigationReady]);

  useEffect(() => {
    if (!hydrated || !preferences.enabled) return;
    let active = true;
    const regions = [...preferences.regions];

    const checkForNewAlerts = async () => {
      if (!active || checking.current) return;
      checking.current = true;
      try {
        const cursor = await getAlertCheckCursor();
        if (!active) return;
        if (!cursor) {
          await setAlertCheckCursor(new Date().toISOString());
          return;
        }

        const results = await Promise.allSettled(
          regions.map((region) => alertRepo.getAlerts(region, locale)),
        );
        if (!active) return;
        if (results.every((result) => result.status === "rejected")) return;

        const alerts = [...new Map(
          results.flatMap((result) => (result.status === "fulfilled" ? result.value : []))
            .map((alert) => [alert.id, alert]),
        ).values()];
        const matched = selectAlertsToNotify(alerts, preferences, cursor, 3);

        if (matched.length > 0 && !(await isPushRegistered())) {
          for (const alert of matched) {
            if (!active) break;
            await presentAlertNotification(alert);
          }
        }
        if (active) await setAlertCheckCursor(new Date().toISOString());
      } finally {
        checking.current = false;
      }
    };

    // Debounce preference edits so rapid chip changes do not refetch every feed.
    const initialCheck = setTimeout(() => { void checkForNewAlerts(); }, 1500);
    const interval = setInterval(() => { void checkForNewAlerts(); }, CHECK_INTERVAL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkForNewAlerts();
    });

    return () => {
      active = false;
      clearTimeout(initialCheck);
      clearInterval(interval);
      subscription.remove();
    };
  }, [hydrated, locale, preferences]);

  return null;
}

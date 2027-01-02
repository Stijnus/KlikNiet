import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Linking, Platform } from "react-native";

import type { AlertItem } from "../domain/scan";
import type { NotificationPreferences } from "../domain/notifications";
import { getLocale, t } from "../i18n/index";
import { getSupabaseClient } from "../lib/supabase";
import { buildAlertSubscriptionPayload } from "./alert-notification-subscription";
import { buildSafeAlertNotification } from "./notifications";

export type NotificationPermissionStatus = "granted" | "denied" | "undetermined" | "unavailable";

export type PushRegistrationState = {
  permission: NotificationPermissionStatus;
  pushRegistered: boolean;
  supported: boolean;
  remoteAvailable: boolean;
};

const NOTIFICATION_CHANNEL_ID = "alerts";
const PUSH_TOKEN_KEY = "@klikniet/notifications/push-token";
const PUSH_REGISTERED_KEY = "@klikniet/notifications/push-registered";

let notificationHandlerConfigured = false;

function isNative(): boolean {
  return Platform.OS === "ios" || Platform.OS === "android";
}

export function configureNotificationHandling(): void {
  if (notificationHandlerConfigured || !isNative()) return;
  notificationHandlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // The handler is best-effort; permission and delivery still report unavailable.
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: t("components.topBar.alerts.label"),
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  } catch {
    // Channel creation is retried before each notification.
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionStatus> {
  if (!isNative()) return "unavailable";
  try {
    const status = await Notifications.getPermissionsAsync();
    if (status.granted) return "granted";
    if (status.status === "denied" || status.status === "undetermined") return status.status;
    return status.canAskAgain ? "undetermined" : "denied";
  } catch {
    return "unavailable";
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionStatus> {
  if (!isNative()) return "unavailable";
  try {
    await ensureAndroidChannel();
    const current = await getNotificationPermissionStatus();
    if (current === "granted" || current === "unavailable") return current;
    const requested = await Notifications.requestPermissionsAsync();
    if (requested.granted) return "granted";
    return requested.status === "undetermined" ? "undetermined" : "denied";
  } catch {
    return "unavailable";
  }
}

export async function openNotificationSettings(): Promise<void> {
  if (!isNative()) return;
  await Linking.openSettings().catch(() => {});
}

function getExpoProjectId(): string | null {
  const configProjectId = Constants.expoConfig?.extra?.eas?.projectId;
  const easProjectId = Constants.easConfig?.projectId;
  return typeof configProjectId === "string" && configProjectId.length > 0
    ? configProjectId
    : typeof easProjectId === "string" && easProjectId.length > 0
      ? easProjectId
      : null;
}

export async function getSavedPushToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(PUSH_TOKEN_KEY);
  } catch {
    return null;
  }
}

async function setPushRegistered(value: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(PUSH_REGISTERED_KEY, value ? "true" : "false");
  } catch {
    // Registration state is only a cache; the backend remains authoritative.
  }
}

export async function isPushRegistered(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PUSH_REGISTERED_KEY)) === "true";
  } catch {
    return false;
  }
}

export async function getPushRegistrationState(): Promise<PushRegistrationState> {
  const [permission, registered] = await Promise.all([
    getNotificationPermissionStatus(),
    isPushRegistered(),
  ]);
  return {
    permission,
    pushRegistered: registered,
    supported: isNative(),
    remoteAvailable: process.env.EXPO_PUBLIC_USE_REMOTE === "true",
  };
}

async function obtainExpoPushToken(): Promise<string | null> {
  if (!isNative()) return null;
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") return null;
  if ((await getNotificationPermissionStatus()) !== "granted") return null;

  const projectId = getExpoProjectId();
  if (!projectId) return null;
  await ensureAndroidChannel();
  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data || null;
  } catch {
    return getSavedPushToken();
  }
}

export async function syncNotificationSubscription(
  preferences: NotificationPreferences,
): Promise<boolean> {
  if (!preferences.enabled) {
    await unregisterNotificationSubscription();
    return false;
  }
  if (!isNative() || process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    await setPushRegistered(false);
    return false;
  }

  const token = await obtainExpoPushToken();
  if (!token) {
    await setPushRegistered(false);
    return false;
  }

  try {
    const payload = buildAlertSubscriptionPayload(
      preferences,
      token,
      Platform.OS === "ios" ? "ios" : "android",
      getLocale(),
    );
    const { data, error } = await getSupabaseClient().functions.invoke("subscribe-alerts", {
      body: payload,
    });
    if (error) throw error;
    const accepted = Boolean(data && typeof data === "object" && (data as { ok?: unknown }).ok === true);
    if (!accepted) throw new Error("Subscription was not accepted");
    try {
      await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
    } catch {
      // The server subscription is already live; storage only helps cleanup.
    }
    await setPushRegistered(true);
    return true;
  } catch {
    // Keep an already-registered flag intact on transient sync failures so the
    // local fallback does not duplicate notifications from the live server push.
    if (!(await isPushRegistered())) await setPushRegistered(false);
    return false;
  }
}

export async function unregisterNotificationSubscription(): Promise<boolean> {
  const token = await getSavedPushToken();
  await setPushRegistered(false);
  if (!token) return true;
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    try { await AsyncStorage.removeItem(PUSH_TOKEN_KEY); } catch {}
    return true;
  }
  try {
    const { data, error } = await getSupabaseClient().functions.invoke("subscribe-alerts", {
      body: { action: "unsubscribe", token },
    });
    if (error) throw error;
    const accepted = Boolean(data && typeof data === "object" && (data as { ok?: unknown }).ok === true);
    if (!accepted) throw new Error("Unsubscribe was not accepted");
    try { await AsyncStorage.removeItem(PUSH_TOKEN_KEY); } catch {}
    return true;
  } catch {
    return false;
  }
}

async function scheduleLocalNotification(
  title: string,
  body: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  if (!isNative()) return false;
  configureNotificationHandling();
  await ensureAndroidChannel();
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: "default",
        data,
      },
      trigger: Platform.OS === "android" ? { channelId: NOTIFICATION_CHANNEL_ID } : null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function presentAlertNotification(alert: AlertItem): Promise<boolean> {
  if ((await getNotificationPermissionStatus()) !== "granted") return false;
  const payload = buildSafeAlertNotification(alert);
  return scheduleLocalNotification(payload.title, payload.body, {
    url: "/alerts",
    alertId: payload.alertId,
    category: payload.category,
  });
}

export async function sendTestNotification(title: string, body: string): Promise<boolean> {
  const permission = await requestNotificationPermission();
  if (permission !== "granted") return false;
  return scheduleLocalNotification(title, body, { url: "/alerts" });
}

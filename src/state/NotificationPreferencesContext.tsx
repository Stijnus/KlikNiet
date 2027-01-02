import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AppState, Platform } from "react-native";

import {
  createDefaultNotificationPreferences,
  normalizeNotificationPreferences,
  type NotificationPreferences,
} from "../domain/notifications";
import { useLocale } from "../i18n/index";
import { notificationPreferencesRepo } from "../repositories/notification-preferences";
import { resetAlertCheckCursor } from "../services/alert-notification-delivery";
import {
  configureNotificationHandling,
  getNotificationPermissionStatus,
  getPushRegistrationState,
  syncNotificationSubscription,
  unregisterNotificationSubscription,
  type NotificationPermissionStatus,
} from "../services/push-notifications";
import { useConfig } from "./ConfigContext";

export type NotificationPushState = {
  permission: NotificationPermissionStatus;
  pushRegistered: boolean;
  syncing: boolean;
  supported: boolean;
  remoteAvailable: boolean;
};

type NotificationPreferencesContextValue = {
  preferences: NotificationPreferences;
  hydrated: boolean;
  updatePreferences: (updates: Partial<NotificationPreferences>) => Promise<void>;
  pushState: NotificationPushState;
  refreshPushState: () => Promise<void>;
};

const defaultPushState: NotificationPushState = {
  permission: "undetermined",
  pushRegistered: false,
  syncing: false,
  supported: Platform.OS === "ios" || Platform.OS === "android",
  remoteAvailable: process.env.EXPO_PUBLIC_USE_REMOTE === "true",
};

const NotificationPreferencesContext = createContext<NotificationPreferencesContextValue>({
  preferences: createDefaultNotificationPreferences(),
  hydrated: false,
  updatePreferences: async () => {},
  pushState: defaultPushState,
  refreshPushState: async () => {},
});

export function NotificationPreferencesProvider({ children }: PropsWithChildren) {
  const config = useConfig();
  const locale = useLocale();
  const initialCountry = useRef(config.country);
  const latestCountry = useRef(config.country);
  latestCountry.current = config.country;
  const latestPreferences = useRef<NotificationPreferences>(
    createDefaultNotificationPreferences(config.country),
  );
  const syncSequence = useRef(0);
  const pendingSync = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [preferences, setPreferences] = useState<NotificationPreferences>(() =>
    createDefaultNotificationPreferences(config.country),
  );
  const [hydrated, setHydrated] = useState(false);
  const [pushState, setPushState] = useState<NotificationPushState>(defaultPushState);

  const refreshPushState = useCallback(async () => {
    const [permission, registration] = await Promise.all([
      getNotificationPermissionStatus(),
      getPushRegistrationState(),
    ]);
    setPushState((previous) => ({
      ...previous,
      ...registration,
      permission,
    }));
  }, []);

  const syncPushState = useCallback(async (next: NotificationPreferences) => {
    const sequence = ++syncSequence.current;
    setPushState((previous) => ({ ...previous, syncing: true }));
    try {
      if (next.enabled) {
        await syncNotificationSubscription(next);
      } else {
        await unregisterNotificationSubscription();
      }
    } catch {
      // Push registration is best-effort; local notifications remain available.
    }
    const observation = await getPushRegistrationState();
    if (sequence !== syncSequence.current) return;
    setPushState({ ...observation, syncing: false });
  }, []);

  useEffect(() => {
    configureNotificationHandling();
    return () => {
      if (pendingSync.current) clearTimeout(pendingSync.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void notificationPreferencesRepo.load(initialCountry.current).then((loaded) => {
      if (!active) return;
      latestPreferences.current = loaded;
      setPreferences(loaded);
      setHydrated(true);
      void refreshPushState();
    });
    return () => {
      active = false;
    };
  }, [refreshPushState]);

  useEffect(() => {
    if (!hydrated) return;
    void syncPushState(latestPreferences.current);
  }, [hydrated, locale, syncPushState]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshPushState();
        void syncPushState(latestPreferences.current);
      }
    });
    return () => subscription.remove();
  }, [refreshPushState, syncPushState]);

  const updatePreferences = useCallback(
    async (updates: Partial<NotificationPreferences>) => {
      const current = latestPreferences.current;
      const next = normalizeNotificationPreferences(
        { ...current, ...updates },
        latestCountry.current,
      );
      await notificationPreferencesRepo.save(next);
      if (next.enabled && !current.enabled) {
        await resetAlertCheckCursor();
      }
      latestPreferences.current = next;
      setPreferences(next);
      if (pendingSync.current) clearTimeout(pendingSync.current);
      setPushState((previous) => ({ ...previous, syncing: true }));
      pendingSync.current = setTimeout(() => {
        pendingSync.current = null;
        void syncPushState(next);
      }, 800);
    },
    [syncPushState],
  );

  return (
    <NotificationPreferencesContext.Provider
      value={{ preferences, hydrated, updatePreferences, pushState, refreshPushState }}
    >
      {children}
    </NotificationPreferencesContext.Provider>
  );
}

export function useNotificationPreferences(): NotificationPreferencesContextValue {
  return useContext(NotificationPreferencesContext);
}

import { isRunningInExpoGo } from "expo";
import AsyncStorage from "@react-native-async-storage/async-storage";

type NavigationIntegration = {
  registerNavigationContainer?: (navigationContainerRef: unknown) => void;
};
type NavigationContainer = {
  addListener: (event: string, listener: () => void) => () => void;
  getCurrentRoute: () => unknown;
};

type SentryLike = {
  init: (options: Record<string, unknown>) => void;
  close: () => PromiseLike<void>;
  getClient: () => { getOptions: () => { enabled?: boolean } } | undefined;
  captureException: (error: unknown, context?: Record<string, unknown>) => string;
  flush?: (timeout?: number) => PromiseLike<boolean>;
  addBreadcrumb?: (breadcrumb: Record<string, unknown>) => void;
  appLoaded?: () => void;
  mobileReplayIntegration?: (options?: Record<string, unknown>) => unknown;
  reactNavigationIntegration?: (options?: Record<string, unknown>) => NavigationIntegration;
};

let sentry: SentryLike | null = null;
let navigationIntegration: NavigationIntegration | null = null;
const CONSENT_KEY = "@klikniet/crash-reporting-consent";
let optedIn = false;
let preferenceRevision = 0;
let initialization: Promise<void> | null = null;
let pendingChange = Promise.resolve();
let navigationContainer: unknown = null;
let navigationSubscriptions: (() => void)[] = [];
let appLoadedMarked = false;
let activeDsn: string | null = null;

function scrubText(value: string): string {
  return value
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/\b(?:\+?\d[\d\s().-]{6,}\d)\b/g, "[phone]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]");
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.map(scrubValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, scrubValue(entry)])
    );
  }
  return value;
}

function loadSentry(): SentryLike | null {
  try {
    // Optional beta dependency. Local/dev builds keep working if it has not been installed yet.
    return require("@sentry/react-native") as SentryLike;
  } catch {
    return null;
  }
}

function enqueueChange(change: () => Promise<void>): Promise<void> {
  const operation = pendingChange.then(change);
  pendingChange = operation.catch(() => {});
  return operation;
}

export function initializeCrashReporting(): Promise<void> {
  if (!initialization) {
    initialization = enqueueChange(async () => {
      try {
        const saved = await AsyncStorage.getItem(CONSENT_KEY);
        if (preferenceRevision > 0) return;
        optedIn = saved === "true";
        if (optedIn) await startCrashReporting();
      } catch {
        // Missing or unreadable consent never enables diagnostics.
        optedIn = false;
        await stopCrashReporting();
      }
    });
  }
  return initialization;
}

export function setCrashReportingEnabled(enabled: boolean): Promise<void> {
  const revision = ++preferenceRevision;
  if (!enabled) {
    optedIn = false;
    const options = sentry?.getClient()?.getOptions();
    if (options) options.enabled = false;
  }
  const restored = initializeCrashReporting();
  return enqueueChange(async () => {
    await restored;
    if (!enabled) {
      optedIn = false;
      try {
        await AsyncStorage.setItem(CONSENT_KEY, "false");
      } finally {
        await stopCrashReporting();
      }
      return;
    }
    try {
      await AsyncStorage.setItem(CONSENT_KEY, "true");
      if (revision !== preferenceRevision) return;
      optedIn = true;
      await startCrashReporting();
    } catch (error) {
      optedIn = false;
      await stopCrashReporting();
      await AsyncStorage.setItem(CONSENT_KEY, "false");
      throw error;
    }
  });
}

async function stopCrashReporting(): Promise<void> {
  const active = sentry;
  sentry = null;
  navigationIntegration = null;
  clearNavigationSubscriptions();
  activeDsn = null;
  if (active) {
    const options = active.getClient()?.getOptions();
    if (options) options.enabled = false;
    await active.close();
  }
}

function clearNavigationSubscriptions() {
  navigationSubscriptions.forEach((remove) => remove());
  navigationSubscriptions = [];
}

function registerNavigation() {
  if (!navigationIntegration || !navigationContainer) return;
  const ref = navigationContainer as NavigationContainer & { current?: NavigationContainer | null };
  const container = typeof ref.addListener === "function" ? ref : ref.current;
  if (!container) return;
  clearNavigationSubscriptions();
  // Sentry 7 does not remove navigation listeners when its client closes.
  navigationIntegration.registerNavigationContainer?.({
    getCurrentRoute: () => "current" in ref && !ref.current ? undefined : container.getCurrentRoute(),
    addListener: (event: string, listener: () => void) => {
      const remove = container.addListener(event, listener);
      navigationSubscriptions.push(remove);
      return remove;
    },
  });
}

async function startCrashReporting(): Promise<void> {
  if (!optedIn || sentry) return;
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  const sdk = loadSentry();
  if (!sdk) return;
  sentry = sdk;
  activeDsn = dsn;

  navigationIntegration = sentry.reactNavigationIntegration?.({
    enableTimeToInitialDisplay: !isRunningInExpoGo(),
  }) ?? null;

  const integrations = [
    navigationIntegration,
    sentry.mobileReplayIntegration?.({
      maskAllText: true,
      maskAllImages: true,
    }),
  ].filter(Boolean);

  await new Promise<void>((resolve) => sdk.init({
    onReady: () => resolve(),
    dsn,
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? "development",
    sendDefaultPii: false,
    tracesSampleRate: __DEV__ ? 1.0 : 0.1,
    // shortcut: profiling stays disabled; re-enable only after device-level opt-out verification.
    profilesSampleRate: 0,
    replaysOnErrorSampleRate: 1.0,
    replaysSessionSampleRate: __DEV__ ? 1.0 : 0.05,
    enableLogs: true,
    integrations,
    enableNativeFramesTracking: !isRunningInExpoGo(),
    enableAutoSessionTracking: true,
    debug: __DEV__,
    beforeSend: (event: unknown) => optedIn ? scrubValue(event) : null,
    beforeSendTransaction: (event: unknown) => optedIn ? scrubValue(event) : null,
    beforeSendLog: (log: unknown) => optedIn ? scrubValue(log) : null,
    beforeBreadcrumb: (breadcrumb: unknown) => optedIn ? scrubValue(breadcrumb) : null,
  }));
  if (optedIn) {
    registerNavigation();
    if (appLoadedMarked) sentry.appLoaded?.();
  }
}

export function registerCrashReportingNavigationContainer(navigationContainerRef: unknown) {
  navigationContainer = navigationContainerRef;
  if (optedIn) registerNavigation();
}

export function markCrashReportingAppLoaded() {
  if (appLoadedMarked) return;
  appLoadedMarked = true;
  if (optedIn) sentry?.appLoaded?.();
}

export function captureException(error: unknown, context?: Record<string, unknown>): string | null {
  if (!optedIn || !sentry) return null;
  return sentry.captureException(error, context ? { extra: scrubValue(context) as Record<string, unknown> } : undefined);
}

export async function flushCrashReporting(timeout = 5000): Promise<boolean> {
  if (!optedIn || !sentry?.flush) return false;
  return sentry.flush(timeout);
}

export function getCrashReportingDiagnostics() {
  const projectId = activeDsn?.match(/\/(\d+)(?:\?.*)?$/)?.[1] ?? "missing";

  return {
    optedIn,
    initialized: Boolean(sentry),
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? "development",
    projectId,
  };
}

export function addCrashBreadcrumb(message: string, data?: Record<string, unknown>) {
  if (!optedIn || !sentry?.addBreadcrumb) return;
  sentry.addBreadcrumb({
    category: "app",
    level: "info",
    message: scrubText(message),
    data: data ? scrubValue(data) : undefined,
  });
}

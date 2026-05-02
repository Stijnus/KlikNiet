import { isRunningInExpoGo } from "expo";
import type { ComponentType } from "react";

type NavigationIntegration = {
  registerNavigationContainer?: (navigationContainerRef: unknown) => void;
};

type SentryLike = {
  init: (options: Record<string, unknown>) => void;
  captureException: (error: unknown, context?: Record<string, unknown>) => string;
  flush?: (timeout?: number) => PromiseLike<boolean>;
  addBreadcrumb?: (breadcrumb: Record<string, unknown>) => void;
  appLoaded?: () => void;
  mobileReplayIntegration?: (options?: Record<string, unknown>) => unknown;
  reactNavigationIntegration?: (options?: Record<string, unknown>) => NavigationIntegration;
  wrap?: <P extends Record<string, unknown>>(component: ComponentType<P>) => ComponentType<P>;
};

let sentry: SentryLike | null = null;
let navigationIntegration: NavigationIntegration | null = null;
let initialized = false;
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
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require("@sentry/react-native") as SentryLike;
  } catch {
    return null;
  }
}

export function initializeCrashReporting() {
  if (initialized) return;
  initialized = true;

  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  sentry = loadSentry();
  if (!sentry) return;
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

  sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? "development",
    sendDefaultPii: false,
    tracesSampleRate: __DEV__ ? 1.0 : 0.1,
    profilesSampleRate: 1.0,
    replaysOnErrorSampleRate: 1.0,
    replaysSessionSampleRate: __DEV__ ? 1.0 : 0.05,
    enableLogs: true,
    integrations,
    enableNativeFramesTracking: !isRunningInExpoGo(),
    enableAutoSessionTracking: true,
    debug: __DEV__,
    beforeSend: (event: unknown) => scrubValue(event),
  });
}

export function registerCrashReportingNavigationContainer(navigationContainerRef: unknown) {
  navigationIntegration?.registerNavigationContainer?.(navigationContainerRef);
}

export function markCrashReportingAppLoaded() {
  if (appLoadedMarked) return;
  appLoadedMarked = true;
  sentry?.appLoaded?.();
}

export function withCrashReporting<P extends Record<string, unknown>>(component: ComponentType<P>) {
  return sentry?.wrap?.(component) ?? component;
}

export function captureException(error: unknown, context?: Record<string, unknown>): string | null {
  if (!sentry) return null;
  return sentry.captureException(error, context ? { extra: scrubValue(context) as Record<string, unknown> } : undefined);
}

export async function flushCrashReporting(timeout = 5000): Promise<boolean> {
  if (!sentry?.flush) return false;
  return sentry.flush(timeout);
}

export function getCrashReportingDiagnostics() {
  const projectId = activeDsn?.match(/\/(\d+)(?:\?.*)?$/)?.[1] ?? "missing";

  return {
    initialized: Boolean(sentry),
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? "development",
    projectId,
  };
}

export function addCrashBreadcrumb(message: string, data?: Record<string, unknown>) {
  if (!sentry?.addBreadcrumb) return;
  sentry.addBreadcrumb({
    category: "app",
    level: "info",
    message: scrubText(message),
    data: data ? scrubValue(data) : undefined,
  });
}

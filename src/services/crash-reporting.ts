type SentryLike = {
  init: (options: Record<string, unknown>) => void;
  captureException: (error: unknown, context?: Record<string, unknown>) => void;
  addBreadcrumb?: (breadcrumb: Record<string, unknown>) => void;
};

let sentry: SentryLike | null = null;
let initialized = false;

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

  sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? "development",
    enableAutoSessionTracking: true,
    beforeSend: (event: unknown) => scrubValue(event),
  });
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  if (!sentry) return;
  sentry.captureException(error, context ? { extra: scrubValue(context) as Record<string, unknown> } : undefined);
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

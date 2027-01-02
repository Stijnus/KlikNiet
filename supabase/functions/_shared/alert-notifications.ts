export const ALERT_LOCALES = ["nl", "fr", "en", "de"] as const;
export type AlertLocale = (typeof ALERT_LOCALES)[number];

export const ALERT_REGIONS = ["BE", "NL", "LU"] as const;
export type AlertRegion = (typeof ALERT_REGIONS)[number];

export const ALERT_TOPICS = [
  "phishing",
  "data_breach",
  "banking",
  "delivery",
  "outage",
  "other",
] as const;
export type AlertTopic = (typeof ALERT_TOPICS)[number];

export const ALERT_IMPORTANCE = ["all", "important", "critical"] as const;
export type AlertImportance = (typeof ALERT_IMPORTANCE)[number];

export const ALERT_RISKS = ["low", "caution", "suspicious", "high_risk"] as const;
export type AlertRisk = (typeof ALERT_RISKS)[number];

export const PUSH_PLATFORMS = ["ios", "android"] as const;
export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

export const MAX_SUBSCRIBE_BODY_BYTES = 16_384;
export const MAX_PUSH_TOKEN_LENGTH = 160;
export const MAX_KEYWORDS = 300;
export const MAX_KEYWORD_LENGTH = 80;
export const MAX_ALERTS_PER_TOKEN = 3;
export const ALERT_RECENCY_DAYS = 30;
export const EXPO_PUSH_BATCH_SIZE = 100;
export const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";

const DAY_MS = 86_400_000;
const EXPO_PUSH_TIMEOUT_MS = 10_000;
const MAX_BODY_LENGTH = 160;
const EXPO_PUSH_TOKEN_PATTERN = /^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{8,128}\]$/;

// Matches http(s)://..., www.example..., and bare domains like sub.example.be/path
// (kept in sync with src/services/notifications.ts buildSafeAlertNotification).
const URL_PATTERN =
  /(?:https?:\/\/[^\s<>()]+|www\.[^\s<>()]+|(?<![@\w.-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:be|nl|lu|eu|com|net|org|info|io|co|me|ly|gy|gd|at|id|cfd|sbs|top|xyz|shop|site|online|click|link|app|dev|de|fr|uk|cc|ru|tk|ml|ga|cf|gq|vip|icu|buzz|club|team|bank|support|gov|pro|biz|live|work|rest|zip|mov|cloud|page|store)(?:\/[^\s<>()]*)?(?=$|[\s/.,;:!?<>()[\]"']))/gi;

export interface AlertPreferences {
  enabled: boolean;
  regions: AlertRegion[];
  topics: AlertTopic[];
  importance: AlertImportance;
  keywords: string[];
}

export interface PushSubscription {
  token: string;
  platform: PushPlatform;
  locale: AlertLocale;
  preferences: AlertPreferences;
}

export type SubscribeRequest =
  | {
    action: "subscribe";
    token: string;
    platform: PushPlatform;
    locale: AlertLocale;
    preferences: AlertPreferences;
  }
  | { action: "unsubscribe"; token: string };

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; error: string };

export interface AlertLike {
  title: string;
  summary: string;
  tag?: string | null;
  source?: string | null;
  source_url?: string | null;
  country: string;
  locale: string;
  risk: string;
  category: string;
}

export interface DispatchableAlert {
  id: string;
  title: string;
  summary: string;
  tag: string;
  risk: AlertRisk;
  category: AlertTopic;
  source: string;
  source_url: string;
  country: AlertRegion;
  locale: AlertLocale;
  created_at: string;
  published: true;
}

export interface SafeAlertPushNotification {
  title: string;
  body: string;
  data: { url: "/alerts"; alertId: string };
  channelId: "alerts";
}

export interface ExpoPushMessage extends SafeAlertPushNotification {
  to: string;
}

export type NotificationLogLevel = "info" | "warn" | "error";
export type NotificationLogger = (
  level: NotificationLogLevel,
  message: string,
  data?: Record<string, unknown>,
) => void;

export interface DispatchAlertNotificationsOptions {
  supabaseUrl: string;
  serviceRoleKey: string;
  insertedAlerts: unknown[];
  nowMs?: number;
  expoAccessToken?: string;
  fetcher?: typeof fetch;
  logger?: NotificationLogger;
}

export interface DispatchAlertNotificationsResult {
  newAlerts: number;
  eligibleAlerts: number;
  enabledTokens: number;
  matchedTokens: number;
  queuedMessages: number;
  batches: number;
  failedBatches: number;
  ticketsOk: number;
  ticketsError: number;
  removedTokens: number;
  skipReason: string | null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isAllowedValue<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function invalidInput<T>(): ValidationResult<T> {
  return { ok: false, status: 400, error: "invalid_input" };
}

export function createDefaultAlertPreferences(): AlertPreferences {
  return {
    enabled: true,
    regions: [...ALERT_REGIONS],
    topics: [...ALERT_TOPICS],
    importance: "all",
    keywords: [],
  };
}

export function isExpoPushToken(value: unknown): value is string {
  return typeof value === "string" &&
    value.length <= MAX_PUSH_TOKEN_LENGTH &&
    EXPO_PUSH_TOKEN_PATTERN.test(value);
}

function parseEnumArray<T extends string>(value: unknown, allowed: readonly T[]): T[] | null {
  if (!Array.isArray(value) || value.length > 32) return null;
  const result: T[] = [];
  for (const item of value) {
    if (!isAllowedValue(item, allowed)) return null;
    if (!result.includes(item)) result.push(item);
  }
  return result;
}

export function validatePreferences(raw: unknown): ValidationResult<AlertPreferences> {
  if (!isPlainObject(raw)) return invalidInput();
  if (typeof raw.enabled !== "boolean") return invalidInput();
  const regions = parseEnumArray(raw.regions, ALERT_REGIONS);
  if (!regions) return invalidInput();
  const topics = parseEnumArray(raw.topics, ALERT_TOPICS);
  if (!topics) return invalidInput();
  if (!isAllowedValue(raw.importance, ALERT_IMPORTANCE)) return invalidInput();
  if (!Array.isArray(raw.keywords) || raw.keywords.length > MAX_KEYWORDS) return invalidInput();

  const keywords: string[] = [];
  for (const item of raw.keywords) {
    if (typeof item !== "string") return invalidInput();
    const trimmed = item.trim();
    if (trimmed.length === 0) continue;
    if (trimmed.length > MAX_KEYWORD_LENGTH) {
      return { ok: false, status: 400, error: "payload_too_large" };
    }
    if (!keywords.includes(trimmed)) keywords.push(trimmed);
  }

  return {
    ok: true,
    value: {
      enabled: raw.enabled,
      regions,
      topics,
      importance: raw.importance,
      keywords,
    },
  };
}

export function validateSubscriptionPayload(body: unknown): ValidationResult<SubscribeRequest> {
  if (!isPlainObject(body)) return invalidInput();
  if (body.action !== "subscribe" && body.action !== "unsubscribe") return invalidInput();
  if (typeof body.token !== "string") return invalidInput();

  const token = body.token.trim();
  if (token.length === 0) return invalidInput();
  if (token.length > MAX_PUSH_TOKEN_LENGTH) {
    return { ok: false, status: 400, error: "payload_too_large" };
  }
  if (!isExpoPushToken(token)) return invalidInput();

  if (body.action === "unsubscribe") {
    return { ok: true, value: { action: "unsubscribe", token } };
  }

  if (!isAllowedValue(body.platform, PUSH_PLATFORMS)) return invalidInput();
  if (!isAllowedValue(body.locale, ALERT_LOCALES)) return invalidInput();
  const preferences = validatePreferences(body.preferences);
  if (!preferences.ok) return preferences;

  return {
    ok: true,
    value: {
      action: "subscribe",
      token,
      platform: body.platform,
      locale: body.locale,
      preferences: preferences.value,
    },
  };
}

export function normalizeStoredPreferences(raw: unknown): AlertPreferences {
  const defaults = createDefaultAlertPreferences();
  if (!isPlainObject(raw)) return defaults;

  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : defaults.enabled;

  let regions = defaults.regions;
  if (Array.isArray(raw.regions)) {
    regions = [];
    for (const item of raw.regions) {
      if (isAllowedValue(item, ALERT_REGIONS) && !regions.includes(item)) regions.push(item);
    }
  }

  let topics = defaults.topics;
  if (Array.isArray(raw.topics)) {
    topics = [];
    for (const item of raw.topics) {
      if (isAllowedValue(item, ALERT_TOPICS) && !topics.includes(item)) topics.push(item);
    }
  }

  const importance = isAllowedValue(raw.importance, ALERT_IMPORTANCE) ? raw.importance : defaults.importance;

  const keywords: string[] = [];
  if (Array.isArray(raw.keywords)) {
    for (const item of raw.keywords) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim();
      if (!trimmed || trimmed.length > MAX_KEYWORD_LENGTH) continue;
      if (!keywords.includes(trimmed)) keywords.push(trimmed);
      if (keywords.length >= MAX_KEYWORDS) break;
    }
  }

  return { enabled, regions, topics, importance, keywords };
}

export function normalizeStoredSubscription(row: unknown): PushSubscription | null {
  if (!isPlainObject(row)) return null;
  if (row.enabled === false) return null;
  if (!isExpoPushToken(row.token)) return null;
  if (!isAllowedValue(row.locale, ALERT_LOCALES)) return null;
  const preferences = normalizeStoredPreferences(row.preferences);
  if (!preferences.enabled) return null;
  const platform = isAllowedValue(row.platform, PUSH_PLATFORMS) ? row.platform : "ios";
  return { token: row.token, platform, locale: row.locale, preferences };
}

export function foldForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function keywordMatchesText(keyword: string, text: string): boolean {
  const foldedKeyword = foldForSearch(keyword).trim();
  if (!foldedKeyword || !text) return false;
  const foldedText = foldForSearch(text);
  const pattern = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])${escapeRegExp(foldedKeyword)}(?:$|[^\\p{L}\\p{N}])`,
    "u",
  );
  return pattern.test(foldedText);
}

export function allowedAlertLocales(
  country: AlertRegion,
  subscriberLocale: AlertLocale,
): AlertLocale[] {
  if (country === "BE") {
    if (subscriberLocale === "fr") return ["fr"];
    if (subscriberLocale === "en") return ["en"];
    // Dutch is the Belgian fallback locale (including German-locale users).
    return ["nl"];
  }
  if (country === "NL") return ["nl"];
  // Luxembourg: German and English map to their own feeds, Dutch falls back to fr+en.
  if (subscriberLocale === "de") return ["de", "en"];
  if (subscriberLocale === "en") return ["en"];
  return ["fr", "en"];
}

export function riskMatchesImportance(risk: AlertRisk, importance: AlertImportance): boolean {
  if (importance === "all") return true;
  if (importance === "important") return risk === "suspicious" || risk === "high_risk";
  return risk === "high_risk";
}

function matchesKeywordInAlert(keyword: string, alert: AlertLike): boolean {
  const fields = [alert.title, alert.summary, alert.tag, alert.source, alert.source_url];
  return fields.some((field) => typeof field === "string" && keywordMatchesText(keyword, field));
}

export function matchesAlertForSubscription(
  alert: AlertLike,
  subscription: Pick<PushSubscription, "locale" | "preferences">,
): boolean {
  const preferences = subscription.preferences;
  if (!preferences || preferences.enabled !== true) return false;
  if (!isAllowedValue(alert.country, ALERT_REGIONS)) return false;
  if (!isAllowedValue(alert.locale, ALERT_LOCALES)) return false;
  if (!isAllowedValue(alert.risk, ALERT_RISKS)) return false;
  if (!isAllowedValue(alert.category, ALERT_TOPICS)) return false;
  if (!preferences.regions.includes(alert.country)) return false;
  if (!allowedAlertLocales(alert.country, subscription.locale).includes(alert.locale)) return false;
  if (!preferences.topics.includes(alert.category)) return false;
  if (!riskMatchesImportance(alert.risk, preferences.importance)) return false;

  const keywords = preferences.keywords.map((keyword) => keyword.trim()).filter(Boolean);
  if (keywords.length === 0) return true;
  return keywords.some((keyword) => matchesKeywordInAlert(keyword, alert));
}

export function normalizeDispatchableAlert(row: unknown): DispatchableAlert | null {
  if (!isPlainObject(row)) return null;
  if (row.published !== true) return null;
  if (typeof row.id !== "string" || row.id.trim().length === 0) return null;
  if (typeof row.title !== "string" || row.title.trim().length === 0) return null;
  if (typeof row.summary !== "string" || row.summary.trim().length === 0) return null;
  if (typeof row.created_at !== "string" || Number.isNaN(Date.parse(row.created_at))) return null;
  if (!isAllowedValue(row.risk, ALERT_RISKS)) return null;
  if (!isAllowedValue(row.category, ALERT_TOPICS)) return null;
  if (!isAllowedValue(row.country, ALERT_REGIONS)) return null;
  if (!isAllowedValue(row.locale, ALERT_LOCALES)) return null;

  return {
    id: row.id.trim(),
    title: row.title,
    summary: row.summary,
    tag: typeof row.tag === "string" ? row.tag : "",
    risk: row.risk,
    category: row.category,
    source: typeof row.source === "string" ? row.source : "",
    source_url: typeof row.source_url === "string" ? row.source_url : "",
    country: row.country,
    locale: row.locale,
    created_at: row.created_at,
    published: true,
  };
}

export function isAlertWithinRecencyWindow(
  createdAt: string,
  nowMs: number = Date.now(),
  windowDays: number = ALERT_RECENCY_DAYS,
): boolean {
  const timestamp = Date.parse(createdAt);
  if (Number.isNaN(timestamp)) return false;
  const cutoff = nowMs - windowDays * DAY_MS;
  return timestamp >= cutoff && timestamp <= nowMs;
}

function stripTrailingUrlPunctuation(match: string): string {
  const trimmed = match.replace(/[.,;:!?]+$/, "");
  return match.slice(trimmed.length);
}

function stripUrlsAndNormalize(input: string): string {
  return input
    .replace(URL_PATTERN, (match) => stripTrailingUrlPunctuation(match))
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
}

function truncateCleanly(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const slice = text.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const base = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${base.trimEnd()}…`;
}

export function buildSafeAlertPushNotification(
  alert: Pick<DispatchableAlert, "id" | "title" | "summary">,
): SafeAlertPushNotification {
  return {
    title: stripUrlsAndNormalize(alert.title),
    body: truncateCleanly(stripUrlsAndNormalize(alert.summary), MAX_BODY_LENGTH),
    data: { url: "/alerts", alertId: alert.id },
    channelId: "alerts",
  };
}

async function fetchWithTimeout(
  fetcher: typeof fetch,
  url: string,
  init: Parameters<typeof fetch>[1],
  timeoutMs: number = EXPO_PUSH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetcher(url, { ...(init ?? {}), signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function dispatchAlertNotifications(
  options: DispatchAlertNotificationsOptions,
): Promise<DispatchAlertNotificationsResult> {
  const fetcher = options.fetcher ?? fetch;
  const logger = options.logger ?? (() => {});
  const nowMs = options.nowMs ?? Date.now();
  const result: DispatchAlertNotificationsResult = {
    newAlerts: 0,
    eligibleAlerts: 0,
    enabledTokens: 0,
    matchedTokens: 0,
    queuedMessages: 0,
    batches: 0,
    failedBatches: 0,
    ticketsOk: 0,
    ticketsError: 0,
    removedTokens: 0,
    skipReason: null,
  };

  try {
    const uniqueAlerts = new Map<string, DispatchableAlert>();
    for (const raw of options.insertedAlerts ?? []) {
      const alert = normalizeDispatchableAlert(raw);
      if (alert) uniqueAlerts.set(alert.id, alert);
    }
    result.newAlerts = uniqueAlerts.size;

    const eligibleAlerts = [...uniqueAlerts.values()]
      .filter((alert) => isAlertWithinRecencyWindow(alert.created_at, nowMs))
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    result.eligibleAlerts = eligibleAlerts.length;
    if (eligibleAlerts.length === 0) {
      result.skipReason = "no_eligible_alerts";
      return result;
    }

    const tokenHeaders = {
      apikey: options.serviceRoleKey,
      Authorization: `Bearer ${options.serviceRoleKey}`,
    };
    let tokenRes: Response;
    try {
      tokenRes = await fetchWithTimeout(
        fetcher,
        `${options.supabaseUrl}/rest/v1/push_tokens?select=token,platform,locale,preferences,enabled&enabled=eq.true`,
        { method: "GET", headers: tokenHeaders },
      );
    } catch (error) {
      logger("warn", "push dispatch token fetch failed", { error: String(error) });
      result.skipReason = "token_fetch_failed";
      return result;
    }
    if (!tokenRes.ok) {
      logger("warn", "push dispatch token fetch failed", { status: tokenRes.status });
      result.skipReason = "token_fetch_failed";
      return result;
    }

    let tokenRows: unknown;
    try {
      tokenRows = await tokenRes.json();
    } catch {
      tokenRows = null;
    }
    if (!Array.isArray(tokenRows)) {
      logger("warn", "push dispatch token response was not an array");
      result.skipReason = "token_fetch_failed";
      return result;
    }

    const subscriptions = new Map<string, PushSubscription>();
    for (const row of tokenRows) {
      const subscription = normalizeStoredSubscription(row);
      if (subscription) subscriptions.set(subscription.token, subscription);
    }
    result.enabledTokens = subscriptions.size;
    if (subscriptions.size === 0) {
      result.skipReason = "no_enabled_tokens";
      return result;
    }

    const messages: ExpoPushMessage[] = [];
    const matchedTokens = new Set<string>();
    for (const subscription of subscriptions.values()) {
      let count = 0;
      for (const alert of eligibleAlerts) {
        if (!matchesAlertForSubscription(alert, subscription)) continue;
        messages.push({ to: subscription.token, ...buildSafeAlertPushNotification(alert) });
        matchedTokens.add(subscription.token);
        count++;
        if (count >= MAX_ALERTS_PER_TOKEN) break;
      }
    }
    result.matchedTokens = matchedTokens.size;
    result.queuedMessages = messages.length;
    if (messages.length === 0) {
      result.skipReason = "no_matching_alerts";
      return result;
    }

    const invalidTokens = new Set<string>();
    for (let i = 0; i < messages.length; i += EXPO_PUSH_BATCH_SIZE) {
      const batch = messages.slice(i, i + EXPO_PUSH_BATCH_SIZE);
      const batchIndex = i / EXPO_PUSH_BATCH_SIZE;
      result.batches++;
      try {
        const headers: Record<string, string> = {
          Accept: "application/json",
          "Content-Type": "application/json",
        };
        if (options.expoAccessToken) {
          headers.Authorization = `Bearer ${options.expoAccessToken}`;
        }
        const response = await fetchWithTimeout(fetcher, EXPO_PUSH_ENDPOINT, {
          method: "POST",
          headers,
          body: JSON.stringify(batch),
        });
        if (!response.ok) {
          result.failedBatches++;
          const detail = await response.text().catch(() => "");
          logger("warn", "Expo push batch failed", {
            batchIndex,
            status: response.status,
            detail: detail.slice(0, 200),
          });
          continue;
        }

        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
        const tickets = isPlainObject(payload) && Array.isArray(payload.data) ? payload.data : null;
        if (!tickets) {
          result.failedBatches++;
          logger("warn", "Expo push batch returned invalid payload", { batchIndex });
          continue;
        }

        for (let j = 0; j < batch.length; j++) {
          const ticket = tickets[j];
          if (!isPlainObject(ticket)) continue;
          if (ticket.status === "ok") {
            result.ticketsOk++;
            continue;
          }
          result.ticketsError++;
          const details = isPlainObject(ticket.details) ? ticket.details : null;
          const errorCode = details && typeof details.error === "string" ? details.error : "";
          const message = typeof ticket.message === "string" ? ticket.message : "";
          if (errorCode === "DeviceNotRegistered" || message.includes("DeviceNotRegistered")) {
            invalidTokens.add(batch[j].to);
          }
        }
      } catch (error) {
        result.failedBatches++;
        logger("warn", "Expo push batch request failed", { batchIndex, error: String(error) });
      }
    }

    for (const token of invalidTokens) {
      try {
        const deleteRes = await fetchWithTimeout(
          fetcher,
          `${options.supabaseUrl}/rest/v1/push_tokens?token=eq.${encodeURIComponent(token)}`,
          {
            method: "DELETE",
            headers: {
              ...tokenHeaders,
              Prefer: "return=minimal",
            },
          },
        );
        if (deleteRes.ok) {
          result.removedTokens++;
        } else {
          logger("warn", "Failed to remove unregistered push token", { status: deleteRes.status });
        }
      } catch (error) {
        logger("warn", "Failed to remove unregistered push token", { error: String(error) });
      }
    }

    logger("info", "push dispatch complete", { ...result });
    return result;
  } catch (error) {
    logger("warn", "push dispatch failed", { error: String(error) });
    result.skipReason = "dispatch_error";
    return result;
  }
}

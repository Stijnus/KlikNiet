import type { CountryCode } from "./country";
import type { AlertCategory } from "./scan";
import { countryCodes } from "./country";

export const NOTIFICATION_TOPICS: readonly AlertCategory[] = [
  "phishing",
  "data_breach",
  "banking",
  "delivery",
  "outage",
  "other",
];

export const NOTIFICATION_IMPORTANCE_LEVELS = ["all", "important", "critical"] as const;
export type NotificationImportance = (typeof NOTIFICATION_IMPORTANCE_LEVELS)[number];

export const MAX_NOTIFICATION_KEYWORDS = 12;
export const MAX_NOTIFICATION_KEYWORD_LENGTH = 48;
export const MAX_NOTIFICATION_ORGANIZATIONS = 60;

export interface NotificationPreferences {
  enabled: boolean;
  regions: CountryCode[];
  topics: AlertCategory[];
  importance: NotificationImportance;
  organizationIds: string[];
  keywords: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function uniqueStrings(values: unknown, maxItems: number, maxLength?: number): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    if (typeof raw !== "string") continue;
    let value = raw.replace(/\s+/g, " ").trim();
    if (maxLength) value = value.slice(0, maxLength).trim();
    if (!value) continue;
    const key = value.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
    if (result.length >= maxItems) break;
  }
  return result;
}

export function createDefaultNotificationPreferences(
  country: CountryCode = "BE",
): NotificationPreferences {
  return {
    enabled: false,
    regions: [country],
    topics: [...NOTIFICATION_TOPICS],
    importance: "important",
    organizationIds: [],
    keywords: [],
  };
}

export function normalizeNotificationPreferences(
  value: unknown,
  fallbackCountry: CountryCode = "BE",
): NotificationPreferences {
  const defaults = createDefaultNotificationPreferences(fallbackCountry);
  if (!isPlainObject(value)) return defaults;

  const regions = Array.isArray(value.regions)
    ? [...new Set(value.regions.filter((region): region is CountryCode =>
        typeof region === "string" && (countryCodes as readonly string[]).includes(region),
      ))]
    : [];
  const topics = Array.isArray(value.topics)
    ? [...new Set(value.topics.filter((topic): topic is AlertCategory =>
        typeof topic === "string" && (NOTIFICATION_TOPICS as readonly string[]).includes(topic),
      ))]
    : [];
  const importance = (NOTIFICATION_IMPORTANCE_LEVELS as readonly string[]).includes(
    value.importance as string,
  )
    ? (value.importance as NotificationImportance)
    : defaults.importance;

  return {
    enabled: value.enabled === true,
    regions: regions.length > 0 ? regions : defaults.regions,
    topics: topics.length > 0 ? topics : defaults.topics,
    importance,
    organizationIds: uniqueStrings(value.organizationIds, MAX_NOTIFICATION_ORGANIZATIONS, 80),
    keywords: uniqueStrings(value.keywords, MAX_NOTIFICATION_KEYWORDS, MAX_NOTIFICATION_KEYWORD_LENGTH),
  };
}

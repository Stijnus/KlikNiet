import type { AlertItem } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import type { NotificationImportance, NotificationPreferences } from "../domain/notifications";
import type { DirectoryOrganization } from "../domain/directory";
import { getDirectoryEntryById } from "../repositories/directory";

export function normalizeMatchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function keywordPattern(keyword: string): RegExp | null {
  const normalized = normalizeMatchText(keyword);
  if (!normalized) return null;
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(normalized)}(?:$|[^a-z0-9])`, "i");
}

export function organizationNotificationKeywords(org: DirectoryOrganization): string[] {
  return [
    org.name,
    org.officialDomain,
    ...(org.aliases ?? []),
    ...org.alertKeywords,
  ]
    .map(normalizeMatchText)
    .filter(Boolean);
}

/**
 * Compiles the selected directory organizations and custom keywords into the
 * plain keyword list shared with the push subscription backend.
 */
export function getNotificationKeywords(preferences: NotificationPreferences): string[] {
  const keywords: string[] = [];
  const seen = new Set<string>();
  const add = (value: string) => {
    const normalized = normalizeMatchText(value);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    keywords.push(normalized);
  };

  for (const organizationId of preferences.organizationIds) {
    const organization = getDirectoryEntryById(organizationId);
    if (!organization) continue;
    for (const keyword of organizationNotificationKeywords(organization)) add(keyword);
  }
  for (const keyword of preferences.keywords) add(keyword);
  return keywords;
}

export function matchesNotificationImportance(
  risk: RiskLevel,
  importance: NotificationImportance,
): boolean {
  if (importance === "all") return true;
  if (importance === "critical") return risk === "high_risk";
  return risk === "suspicious" || risk === "high_risk";
}

export function matchesNotificationPreferences(
  alert: AlertItem,
  preferences: NotificationPreferences,
): boolean {
  if (!preferences.enabled || alert.evergreen) return false;
  if (!preferences.regions.includes(alert.country)) return false;
  if (!preferences.topics.includes(alert.category ?? "phishing")) return false;
  if (!matchesNotificationImportance(alert.risk, preferences.importance)) return false;

  const keywords = getNotificationKeywords(preferences);
  if (keywords.length === 0) return true;

  const haystack = normalizeMatchText(
    `${alert.title} ${alert.summary} ${alert.tag} ${alert.source} ${alert.sourceUrl ?? ""}`,
  );
  return keywords.some((keyword) => keywordPattern(keyword)?.test(haystack) ?? false);
}

export function selectAlertsToNotify(
  alerts: AlertItem[],
  preferences: NotificationPreferences,
  afterIso: string | null,
  limit = 3,
): AlertItem[] {
  if (!preferences.enabled || !afterIso || limit <= 0) return [];
  const after = Date.parse(afterIso);
  if (Number.isNaN(after)) return [];

  const seen = new Set<string>();
  return alerts
    .filter((alert) => {
      if (seen.has(alert.id)) return false;
      const published = Date.parse(alert.createdAt);
      if (Number.isNaN(published) || published <= after) return false;
      if (!matchesNotificationPreferences(alert, preferences)) return false;
      seen.add(alert.id);
      return true;
    })
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, limit);
}

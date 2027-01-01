import type { AlertCategory, AlertItem } from "../domain/scan";
import type { CountryCode } from "../domain/country";

export interface SafeAlertNotificationPayload {
  title: string;
  body: string;
  category: AlertCategory;
  country: CountryCode;
  alertId: string;
}

const MAX_BODY_LENGTH = 160;

// Matches http(s)://..., www.example..., and bare domains like sub.example.be/path
const URL_PATTERN =
  /(?:https?:\/\/[^\s<>()]+|www\.[^\s<>()]+|(?<![@\w.-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:be|nl|lu|eu|com|net|org|info|io|co|me|ly|gy|gd|at|id|cfd|sbs|top|xyz|shop|site|online|click|link|app|dev|de|fr|uk|cc|ru|tk|ml|ga|cf|gq|vip|icu|buzz|club|team|bank|support|gov|pro|biz|live|work|rest|zip|mov|cloud|page|store)(?:\/[^\s<>()]*)?(?=$|[\s/.,;:!?<>()[\]"']))/gi;

function stripTrailingUrlPunctuation(match: string): string {
  // Keep sentence punctuation that directly follows a URL outside the match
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

/**
 * Builds a push notification payload for a security alert.
 * Safety rule: never include clickable URLs, attachments, or payment requests.
 */
export function buildSafeAlertNotification(alert: AlertItem): SafeAlertNotificationPayload {
  const title = stripUrlsAndNormalize(alert.title);
  const rawBody = stripUrlsAndNormalize(alert.summary);
  const body = truncateCleanly(rawBody, MAX_BODY_LENGTH);

  return {
    title,
    body,
    category: alert.category ?? "other",
    country: alert.country,
    alertId: alert.id,
  };
}

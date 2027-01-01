import { t } from "../i18n/index";

export function formatTimeAgo(isoDate: string, now = Date.now()): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return "";
  const diffMs = now - ts;
  const diffSec = Math.floor(diffMs / 1_000);
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHour = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);
  const diffWeek = Math.floor(diffMs / (7 * 86_400_000));

  if (diffSec < 60) return t("timeAgo.now");
  if (diffMin < 60) return t(diffMin === 1 ? "timeAgo.minute" : "timeAgo.minutes", { count: diffMin });
  if (diffHour < 24) return t(diffHour === 1 ? "timeAgo.hour" : "timeAgo.hours", { count: diffHour });
  if (diffDay < 7) return t(diffDay === 1 ? "timeAgo.day" : "timeAgo.days", { count: diffDay });
  return t(diffWeek === 1 ? "timeAgo.week" : "timeAgo.weeks", { count: diffWeek });
}

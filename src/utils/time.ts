export function formatTimeAgo(isoDate: string, now = Date.now()): string {
  const diffMs = now - new Date(isoDate).getTime();
  const diffSec = Math.floor(diffMs / 1_000);
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHour = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);
  const diffWeek = Math.floor(diffMs / (7 * 86_400_000));

  if (diffSec < 60) return "zojuist";
  if (diffMin < 60) return diffMin === 1 ? "1 minuut geleden" : `${diffMin} minuten geleden`;
  if (diffHour < 24) return diffHour === 1 ? "1 uur geleden" : `${diffHour} uur geleden`;
  if (diffDay < 7) return diffDay === 1 ? "1 dag geleden" : `${diffDay} dagen geleden`;
  return diffWeek === 1 ? "1 week geleden" : `${diffWeek} weken geleden`;
}

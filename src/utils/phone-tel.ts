/**
 * Formats a raw phone number string into a safe `tel:` URI.
 * Strips whitespace, dashes, dots, and parentheses, keeping a single leading `+`.
 * Returns `null` if fewer than 3 digits remain.
 */
export function toTelHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasLeadingPlus = /^\(?\+/.test(trimmed);
  const withoutTrunkZero = trimmed.replace(/^(\(?\+|00)(\d{1,3})[\s.-]*\(0\)/, "$1$2");
  const digits = withoutTrunkZero.replace(/\D/g, "");
  if (digits.length < 3) return null;

  return `tel:${hasLeadingPlus ? "+" : ""}${digits}`;
}

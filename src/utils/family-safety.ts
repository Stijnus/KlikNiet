import { t } from "../i18n/index";

export const FAMILY_RULE_KEYS = [
  "familySafety.rule.1",
  "familySafety.rule.2",
  "familySafety.rule.3",
  "familySafety.rule.4",
  "familySafety.rule.5",
] as const;

/**
 * Builds a shareable family anti-scam agreement text.
 * Intentionally omits any saved family codeword so it is never sent over chat/SMS.
 */
export function buildFamilyChecklistShareText(): string {
  const lines = [
    t("familySafety.share.header"),
    "",
    ...FAMILY_RULE_KEYS.map((key, index) => `${index + 1}. ${t(key)}`),
    "",
    t("familySafety.share.codewordReminder"),
  ];
  return lines.join("\n");
}

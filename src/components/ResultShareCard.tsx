import { StyleSheet, View } from "react-native";

import type { ScanResult } from "../domain/scan";
import { radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { useT } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";
import { Icon } from "./Icon";
import { RiskBadge } from "./RiskBadge";
import { Body, Headline, Meta } from "./ui/Typography";
import { Stack, Row } from "./ui/Layout";

type Props = {
  result: ScanResult;
};

const KIND_LABEL_KEYS: Record<ScanResult["kind"], string> = {
  link: "components.shareCard.kind.link",
  phone: "components.shareCard.kind.phone",
  screenshot: "components.shareCard.kind.screenshot",
  message: "components.shareCard.kind.message",
  qr: "components.shareCard.kind.qr",
  "email-header": "components.shareCard.kind.emailHeader",
};

export function ResultShareCard({ result }: Props) {
  const t = useT();
  const themeColors = useThemeColors();
  return (
    <View style={[styles.card, { backgroundColor: themeColors.surfaceRaised }]} collapsable={false}>
      <Row justify="space-between" align="center" style={styles.header}>
        <Row gap="xs" align="center" style={styles.brandGroup}>
          <Icon name="shield-checkmark" size="sm" color={themeColors.primary} />
          <Meta color={themeColors.primary}>KlikNiet</Meta>
        </Row>
        <Meta color={themeColors.textSoft} align="right" style={styles.kindLabel}>
          {t(KIND_LABEL_KEYS[result.kind] as TranslationKey)}
        </Meta>
      </Row>
      <Stack gap="sm" style={styles.body}>
        <RiskBadge risk={result.risk} />
        <Headline>{result.headline}</Headline>
        <Body color={themeColors.textSoft}>{result.summary}</Body>
      </Stack>

      {result.evidence.length > 0 ? (
        <Stack gap="xs" style={[styles.section, { borderTopColor: themeColors.borderSubtle }]}>
          <Meta color={themeColors.textMuted} style={styles.sectionTitle}>
            {t("components.shareCard.observedDetails")}
          </Meta>
          {result.evidence.slice(0, 4).map((item) => (
            <Stack key={item.label} gap={2}>
              <Meta color={themeColors.textSoft}>{item.label}</Meta>
              <Meta
                color={item.highlighted ? themeColors.error : themeColors.text}
                weight={item.highlighted ? "600" : undefined}
                style={{ flexShrink: 1 }}
              >
                {item.value}
              </Meta>
            </Stack>
          ))}
        </Stack>
      ) : null}

      {result.reasons.length > 0 ? (
        <Stack gap="xs" style={[styles.section, { borderTopColor: themeColors.borderSubtle }]}>
          <Meta color={themeColors.textMuted} style={styles.sectionTitle}>
            {t("components.shareCard.reasons")}
          </Meta>
          {result.reasons.slice(0, 3).map((reason) => (
            <Body key={reason.id} color={themeColors.textSoft}>
              {reason.label}
            </Body>
          ))}
        </Stack>
      ) : null}

      <Meta color={themeColors.textMuted} style={styles.footer}>
        {t("components.shareCard.footer")}
      </Meta>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
    width: 340,
  },
  header: {
    gap: spacing.sm,
  },
  brandGroup: {
    flexShrink: 0,
  },
  kindLabel: {
    flex: 1,
    minWidth: 0,
  },
  body: {},
  section: {
    borderTopWidth: 1,
    paddingTop: spacing.sm,
  },
  sectionTitle: {
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  footer: {
    marginTop: spacing.xs,
  },
});

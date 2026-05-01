import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { ScanResult } from "../domain/scan";
import { colors, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { RiskBadge } from "./RiskBadge";
import { Body, Headline, Meta } from "./ui/Typography";
import { Stack, Row } from "./ui/Layout";

type Props = {
  result: ScanResult;
};

const KIND_LABELS: Record<ScanResult["kind"], string> = {
  link: "Linkscan",
  phone: "Nummercheck",
  screenshot: "Screenshotcheck",
  message: "Berichtcheck",
  qr: "QR-check",
  "email-header": "E-mailheadercheck",
};

export function ResultShareCard({ result }: Props) {
  const themeColors = useThemeColors();
  return (
    <View style={[styles.card, { backgroundColor: themeColors.surfaceRaised }]} collapsable={false}>
      <Row justify="space-between" align="center" style={styles.header}>
        <Row gap="xs" align="center" style={styles.brandGroup}>
          <Ionicons name="shield-checkmark" size={16} color={themeColors.primary} />
          <Meta color={themeColors.primary}>KlikNiet</Meta>
        </Row>
        <Meta color={themeColors.textSoft} align="right" style={styles.kindLabel}>
          {KIND_LABELS[result.kind]}
        </Meta>
      </Row>
      <Stack gap="sm" style={styles.body}>
        <RiskBadge risk={result.risk} />
        <Headline>{result.headline}</Headline>
        <Body color={themeColors.textSecondary}>{result.summary}</Body>
      </Stack>
      <Meta color={themeColors.textMuted} style={styles.footer}>
        klikniet.be - Bescherm jezelf tegen phishing
      </Meta>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceRaised,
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
  footer: {
    marginTop: spacing.xs,
  },
});

import { forwardRef } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { ScanResult } from "../domain/scan";
import { colors, radii, spacing } from "../theme/tokens";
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
};

export const ResultShareCard = forwardRef<View, Props>(({ result }, ref) => {
  return (
    <View ref={ref} style={styles.card} collapsable={false}>
      <Row justify="space-between" align="center" style={styles.header}>
        <Row gap="xs" align="center">
          <Ionicons name="shield-checkmark" size={16} color={colors.primary} />
          <Meta color={colors.primary}>KlikNiet</Meta>
        </Row>
        <Meta color={colors.textSoft}>{KIND_LABELS[result.kind]}</Meta>
      </Row>
      <Stack gap="sm" style={styles.body}>
        <RiskBadge risk={result.risk} />
        <Headline>{result.headline}</Headline>
        <Body color={colors.textSecondary}>{result.summary}</Body>
      </Stack>
      <Meta color={colors.textMuted} style={styles.footer}>
        klikniet.be — Bescherm jezelf tegen phishing
      </Meta>
    </View>
  );
});

ResultShareCard.displayName = "ResultShareCard";

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
    width: 340,
  },
  header: {
    // row layout
  },
  body: {
    // stack layout
  },
  footer: {
    marginTop: spacing.xs,
  },
});

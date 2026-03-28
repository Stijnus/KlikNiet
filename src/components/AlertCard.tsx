import { StyleSheet, View } from "react-native";

import type { AlertItem } from "../domain/scan";
import { colors, spacing, typography } from "../theme/tokens";
import { formatTimeAgo } from "../utils/time";
import { RiskBadge } from "./RiskBadge";
import { Surface } from "./ui/Surface";
import { Stack, Row } from "./ui/Layout";
import { Typography, Title, Body, Meta } from "./ui/Typography";

type AlertCardProps = {
  alert: AlertItem;
  variant?: "lead" | "brief";
};

export function AlertCard({ alert, variant = "brief" }: AlertCardProps) {
  const lead = variant === "lead";
  const tone = alert.risk === "high_risk" ? "muted" : "default";

  return (
    <Surface
      tone={lead ? "accent" : tone}
      variant={lead ? "editorial" : "panel"}
      padding="md"
      gap="md"
      style={lead && styles.leadCard}
    >
      <Row justify="space-between">
        <RiskBadge risk={alert.risk} />
        <Meta color={colors.textSoft}>{formatTimeAgo(alert.createdAt)}</Meta>
      </Row>

      <Stack gap="xs">
        <Title style={lead && styles.leadTitle}>{alert.title}</Title>
        <Body color={colors.textSecondary}>{alert.summary}</Body>
      </Stack>
      <Meta color={colors.textSoft}>{alert.source} • {alert.tag}</Meta>
    </Surface>
  );
}

const styles = StyleSheet.create({
  leadCard: {
    // any specific lead card overrides
  },
  leadTitle: {
    fontSize: 20,
    lineHeight: 24,
  },
});

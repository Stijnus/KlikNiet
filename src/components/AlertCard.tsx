import { Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { AlertItem } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import { spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { formatTimeAgo } from "../utils/time";
import { Surface } from "./ui/Surface";
import { Stack, Row, Box } from "./ui/Layout";
import { Title, Body, Meta } from "./ui/Typography";

const riskIcon: Record<RiskLevel, keyof typeof Ionicons.glyphMap> = {
  low: "checkmark-circle-outline",
  caution: "alert-circle-outline",
  suspicious: "warning-outline",
  high_risk: "flame-outline",
};

type AlertCardProps = {
  alert: AlertItem;
  variant?: "lead" | "brief";
};

export function AlertCard({ alert, variant = "brief" }: AlertCardProps) {
  const themeColors = useThemeColors();
  const lead = variant === "lead";
  const iconSize = lead ? 22 : 18;
  const containerSize = lead ? 44 : 36;
  const riskSurface: Record<RiskLevel, string> = {
    low: themeColors.secondaryContainer,
    caution: themeColors.cautionSoft,
    suspicious: themeColors.tertiaryFixed,
    high_risk: themeColors.errorContainer,
  };
  const riskAccent: Record<RiskLevel, string> = {
    low: themeColors.onSecondaryContainer,
    caution: themeColors.caution,
    suspicious: themeColors.tertiary,
    high_risk: themeColors.error,
  };
  const accent = riskAccent[alert.risk];
  const surface = riskSurface[alert.risk];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={alert.title}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Surface
        tone="default"
        variant={lead ? "editorial" : "quiet"}
        gap="md"
        style={lead ? { backgroundColor: surface } : undefined}
      >
        <Row gap="sm" align="flex-start">
          <Box
            background={surface}
            radius={12}
            width={containerSize}
            height={containerSize}
            align="center"
            justify="center"
            style={lead ? styles.leadIconContainer : undefined}
          >
            <Ionicons name={riskIcon[alert.risk]} size={iconSize} color={accent} />
          </Box>
          <Stack flex={1} gap={2}>
            <Meta color={accent} style={styles.tagLabel}>
              {alert.tag}
            </Meta>
            <Title style={lead ? styles.leadTitle : undefined}>{alert.title}</Title>
          </Stack>
        </Row>

        <Body color={themeColors.textSecondary}>{alert.summary}</Body>

        <Row justify="space-between">
          <Meta color={themeColors.textSoft}>{alert.source}</Meta>
          <Meta color={themeColors.textSoft}>{formatTimeAgo(alert.createdAt)}</Meta>
        </Row>
      </Surface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.88,
  },
  tagLabel: {
    textTransform: "uppercase",
    fontSize: 10,
    letterSpacing: 0.8,
  },
  leadTitle: {
    fontSize: 20,
    lineHeight: 24,
  },
  leadIconContainer: {
    backgroundColor: "rgba(255,255,255,0.55)",
  },
});

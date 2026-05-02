import { Pressable, StyleSheet } from "react-native";

import type { AlertItem } from "../domain/scan";
import { iconContainers, radii, withOpacity, opacity } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { riskVisuals } from "../theme/risk-visuals";
import { formatTimeAgo } from "../utils/time";
import { Icon } from "./Icon";
import { Surface } from "./ui/Surface";
import { Stack, Row, Box } from "./ui/Layout";
import { Title, Body, Meta, Headline } from "./ui/Typography";

type AlertCardProps = {
  alert: AlertItem;
  variant?: "lead" | "brief";
};

export function AlertCard({ alert, variant = "brief" }: AlertCardProps) {
  const colors = useThemeColors();
  const lead = variant === "lead";
  const visual = riskVisuals[alert.risk];

  const accent = colors[visual.accent];
  const surface = colors[visual.surface];

  const containerSize = lead ? iconContainers.lg : iconContainers.md;
  const iconSize = lead ? "xl" : "md";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={alert.title}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}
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
            radius={radii.xs}
            width={containerSize}
            height={containerSize}
            align="center"
            justify="center"
            style={lead ? { backgroundColor: withOpacity(colors.white, 0.55) } : undefined}
          >
            <Icon name={visual.iconLead} size={iconSize} color={accent} />
          </Box>
          <Stack flex={1} gap={2}>
            <Meta color={accent} style={styles.tagLabel}>
              {alert.tag}
            </Meta>
            {lead ? <Headline>{alert.title}</Headline> : <Title>{alert.title}</Title>}
          </Stack>
        </Row>

        <Body color={colors.textSoft}>{alert.summary}</Body>

        <Row justify="space-between">
          <Meta color={colors.textSoft}>{alert.source}</Meta>
          <Meta color={colors.textSoft}>{formatTimeAgo(alert.createdAt)}</Meta>
        </Row>
      </Surface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tagLabel: {
    textTransform: "uppercase",
  },
});

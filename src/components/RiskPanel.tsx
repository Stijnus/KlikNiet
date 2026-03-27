import { StyleSheet, View } from "react-native";

import { riskConfig, type RiskLevel } from "../domain/risk";
import { colors, spacing, typography } from "../theme/tokens";
import { RiskBadge } from "./RiskBadge";
import { Surface } from "./ui/Surface";
import { Stack, Row, Box } from "./ui/Layout";
import { Typography, Title, Body, Meta } from "./ui/Typography";

type RiskPanelProps = {
  risk: RiskLevel;
  contextLabel: string;
  variant?: "panel" | "hero";
};

export function RiskPanel({ risk, contextLabel, variant = "panel" }: RiskPanelProps) {
  const config = riskConfig[risk];

  return (
    <Surface
      tone="default"
      variant={variant === "hero" ? "hero" : "panel"}
      padding="md"
      gap="md"
      style={variant === "hero" ? { backgroundColor: config.ui.surface } : undefined}
    >
      <RiskBadge risk={risk} />
      <Stack gap="xs">
        <Meta color={colors.textSoft}>{contextLabel}</Meta>
        <Title>{config.title}</Title>
        <Body color={colors.textMuted}>{config.description}</Body>
      </Stack>
      <Stack gap="xs">
        <Meta color={colors.textSoft}>Aanpak</Meta>
        <Title style={{ textTransform: "capitalize" }}>{config.actions[0]}</Title>
      </Stack>
    </Surface>
  );
}

const styles = StyleSheet.create({});

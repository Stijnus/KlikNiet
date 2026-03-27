import { StyleSheet, Text, View } from "react-native";

import type { RiskLevel } from "../domain/risk";
import { colors, radii, spacing, typography } from "../theme/tokens";

type RiskBadgeProps = {
  risk: RiskLevel;
};

export function RiskBadge({ risk }: RiskBadgeProps) {
  const isSafe = risk === "low" || risk === "caution";
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: isSafe ? colors.secondaryContainer : colors.tertiaryContainer,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          {
            color: isSafe ? colors.onSecondaryContainer : colors.onTertiaryFixed,
          },
        ]}
      >
        {labelByRisk[risk]}
      </Text>
    </View>
  );
}

const labelByRisk: Record<RiskLevel, string> = {
  low: "Laag risico",
  caution: "Controle nodig",
  suspicious: "Verdacht",
  high_risk: "Hoog risico",
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  label: {
    ...typography.label,
  },
});

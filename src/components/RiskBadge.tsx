import { StyleSheet, Text, View } from "react-native";

import type { RiskLevel } from "../domain/risk";
import { radii, spacing, typography } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { riskVisuals } from "../theme/risk-visuals";

type RiskBadgeProps = {
  risk: RiskLevel;
};

export function RiskBadge({ risk }: RiskBadgeProps) {
  const colors = useThemeColors();
  const visual = riskVisuals[risk];

  const backgroundColor = visual.isSafe ? colors.primary : colors.tertiaryContainer;
  const textColor = visual.isSafe ? colors.textInverse : colors.onTertiaryFixed;

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`Risiconiveau: ${visual.label}`}
      style={[styles.badge, { backgroundColor }]}
    >
      <Text style={[styles.label, { color: textColor }]}>{visual.label}</Text>
    </View>
  );
}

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

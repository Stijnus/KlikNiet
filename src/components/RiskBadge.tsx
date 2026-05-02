import { StyleSheet, Text, View } from "react-native";

import type { RiskLevel } from "../domain/risk";
import { radii, spacing, typography } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { getRiskLabel, riskVisuals } from "../theme/risk-visuals";
import { useT } from "../i18n/index";

type RiskBadgeProps = {
  risk: RiskLevel;
};

export function RiskBadge({ risk }: RiskBadgeProps) {
  const t = useT();
  const colors = useThemeColors();
  const visual = riskVisuals[risk];

  const backgroundColor = visual.isSafe ? colors.primary : colors.tertiaryContainer;
  const textColor = visual.isSafe ? colors.textInverse : colors.onTertiaryFixed;
  const label = getRiskLabel(risk);

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={t("components.riskBadge.a11y", { label })}
      style={[styles.badge, { backgroundColor }]}
    >
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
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

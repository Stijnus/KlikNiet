import { StyleSheet, Text, View } from "react-native";

import type { RiskLevel } from "../domain/risk";
import { radii, spacing, typography, withOpacity } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { getRiskLabel, riskVisuals } from "../theme/risk-visuals";
import { useT } from "../i18n/index";
import { Icon } from "./Icon";

type RiskBadgeProps = {
  risk: RiskLevel;
  elevated?: boolean;
};

export function RiskBadge({ risk, elevated = false }: RiskBadgeProps) {
  const t = useT();
  const colors = useThemeColors();
  const visual = riskVisuals[risk];

  const backgroundColor = elevated ? colors.surfaceRaised : colors[visual.surface];
  const textColor = colors[visual.accent];
  const label = getRiskLabel(risk);

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={t("components.riskBadge.a11y", { label })}
      style={[
        styles.badge,
        { backgroundColor },
        elevated && { borderWidth: 1, borderColor: withOpacity(textColor, 0.28) },
      ]}
    >
      <Icon name={visual.icon} size="sm" color={textColor} />
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    gap: spacing.xxs,
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  label: {
    ...typography.label,
    flexShrink: 1,
  },
});

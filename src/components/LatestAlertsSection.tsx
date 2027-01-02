import { router } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import { useT } from "../i18n/index";
import { useAlertsFeed } from "../state/useAlertsFeed";
import { opacity, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { AlertCard } from "./AlertCard";
import { Icon } from "./Icon";
import { Row, Stack } from "./ui/Layout";
import { Label } from "./ui/Typography";

type LatestAlertsSectionProps = {
  maxItems?: number;
};

export function LatestAlertsSection({ maxItems = 2 }: LatestAlertsSectionProps) {
  const { alerts, status } = useAlertsFeed();
  const colors = useThemeColors();
  const t = useT();

  if (status !== "ready") return null;

  const liveAlerts = alerts.filter((alert) => !alert.evergreen);
  const visibleAlerts = liveAlerts.slice(0, Math.max(0, maxItems));
  if (visibleAlerts.length === 0) return null;

  const viewAllLabel = t("alerts.viewAll", { count: liveAlerts.length });

  return (
    <Stack gap="sm">
      <Row justify="space-between" align="center" gap="sm">
        <Label color={colors.textSoft} accessibilityRole="header">
          {t("alerts.current.title")}
        </Label>
        <Pressable
          onPress={() => router.navigate("/alerts")}
          accessibilityRole="button"
          accessibilityLabel={viewAllLabel}
          hitSlop={spacing.xs}
          style={({ pressed }) => [styles.viewAll, pressed && { opacity: opacity.pressed }]}
        >
          <Label color={colors.jade}>{viewAllLabel}</Label>
          <Icon name="chevron-forward" size="xs" color={colors.jade} />
        </Pressable>
      </Row>
      <Stack gap="sm">
        {visibleAlerts.map((alert) => (
          <AlertCard key={alert.id} alert={alert} variant="brief" />
        ))}
      </Stack>
    </Stack>
  );
}

const styles = StyleSheet.create({
  viewAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xxs,
    paddingVertical: spacing.xxs,
  },
});

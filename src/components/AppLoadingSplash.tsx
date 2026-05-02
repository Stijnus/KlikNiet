import { ActivityIndicator, StyleSheet, View } from "react-native";

import { spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { useT } from "../i18n/index";

export function AppLoadingSplash() {
  const t = useT();
  const colors = useThemeColors();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t("components.loading.a11y")}
      accessibilityState={{ busy: true }}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
});

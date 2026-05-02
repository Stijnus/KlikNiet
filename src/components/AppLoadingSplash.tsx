import { ActivityIndicator, StyleSheet, View } from "react-native";

import { spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";

export function AppLoadingSplash() {
  const colors = useThemeColors();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="App wordt geladen"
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

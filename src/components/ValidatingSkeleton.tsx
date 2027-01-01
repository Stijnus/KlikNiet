import { useEffect, useRef } from "react";
import { Animated, Platform, StyleSheet, View } from "react-native";
import type { DimensionValue } from "react-native";

import { motion, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { useT } from "../i18n/index";

const BAR_HEIGHTS = {
  meta: 12,
  body: spacing.md,
  bodyDense: 14,
  title: 22,
} as const;

function SkeletonBar({ width, height = BAR_HEIGHTS.body }: { width: DimensionValue; height?: number }) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  const colors = useThemeColors();

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: motion.slow + 380, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(opacity, { toValue: 0.4, duration: motion.slow + 380, useNativeDriver: Platform.OS !== "web" }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.bar,
        { width, height, opacity, backgroundColor: colors.surfaceContainerHigh },
      ]}
    />
  );
}

export function ValidatingSkeleton() {
  const t = useT();
  const colors = useThemeColors();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t("components.validating.a11y")}
      accessibilityState={{ busy: true }}
      style={styles.container}
    >
      <View style={[styles.card, { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft }]}>
        <SkeletonBar width="40%" height={BAR_HEIGHTS.meta} />
        <SkeletonBar width="80%" height={BAR_HEIGHTS.title} />
        <SkeletonBar width="90%" height={BAR_HEIGHTS.body} />
        <SkeletonBar width="65%" height={BAR_HEIGHTS.body} />
      </View>
      <View style={[styles.card, { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft }]}>
        <SkeletonBar width="50%" height={BAR_HEIGHTS.body} />
        <SkeletonBar width="95%" height={BAR_HEIGHTS.bodyDense} />
        <SkeletonBar width="85%" height={BAR_HEIGHTS.bodyDense} />
        <SkeletonBar width="70%" height={BAR_HEIGHTS.bodyDense} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  bar: {
    borderRadius: radii.sm,
  },
});

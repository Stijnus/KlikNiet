import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import type { DimensionValue } from "react-native";
import { colors, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";

function SkeletonBar({ width, height = 16 }: { width: DimensionValue; height?: number }) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  const themeColors = useThemeColors();

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[styles.bar, { width, height, opacity, backgroundColor: themeColors.surfaceContainerHigh }]}
    />
  );
}

export function ValidatingSkeleton() {
  const themeColors = useThemeColors();
  return (
    <View style={styles.container}>
      <View style={[styles.card, { backgroundColor: themeColors.surfaceRaised }]}>
        <SkeletonBar width="40%" height={12} />
        <SkeletonBar width="80%" height={22} />
        <SkeletonBar width="90%" height={16} />
        <SkeletonBar width="65%" height={16} />
      </View>
      <View style={[styles.card, { backgroundColor: themeColors.surfaceRaised }]}>
        <SkeletonBar width="50%" height={16} />
        <SkeletonBar width="95%" height={14} />
        <SkeletonBar width="85%" height={14} />
        <SkeletonBar width="70%" height={14} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  bar: {
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: radii.sm,
  },
});

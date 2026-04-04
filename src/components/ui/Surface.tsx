import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, gradients, radii, shadows, spacing } from "../../theme/tokens";
import { Box } from "./Layout";

export type SurfaceTone = "default" | "muted" | "accent" | "critical" | "glass" | "tint";
export type SurfaceVariant = "panel" | "hero" | "editorial" | "inset" | "quiet";

interface SurfaceProps {
  tone?: SurfaceTone;
  variant?: SurfaceVariant;
  style?: StyleProp<ViewStyle>;
  padding?: keyof typeof spacing | number;
  paddingTop?: keyof typeof spacing | number;
  paddingBottom?: keyof typeof spacing | number;
  paddingX?: keyof typeof spacing | number;
  paddingY?: keyof typeof spacing | number;
  margin?: keyof typeof spacing | number;
  gap?: keyof typeof spacing | number;
  children?: React.ReactNode;
}

export const Surface: React.FC<SurfaceProps> = ({
  children,
  tone = "default",
  variant = "panel",
  padding,
  gap,
  style,
}) => {
  const gradientTone = (tone === "accent" || tone === "tint") && (variant === "hero" || variant === "editorial");

  return (
    <Box
      style={[styles.base, variantStyles[variant], toneStyles[tone], style]}
      padding={padding ?? variantPaddings[variant].padding}
      paddingBottom={variantPaddings[variant].paddingBottom}
      gap={gap}
    >
      {gradientTone ? (
        <LinearGradient
          colors={tone === "tint" ? gradients.hero : gradients.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientFill}
        />
      ) : null}
      <View style={styles.content}>{children}</View>
    </Box>
  );
};

const toneStyles = StyleSheet.create({
  default: {
    backgroundColor: colors.surfaceRaised,
  },
  muted: {
    backgroundColor: colors.surfaceMuted,
  },
  accent: {
    backgroundColor: colors.surfaceAccent,
  },
  critical: {
    backgroundColor: colors.surfaceCritical,
  },
  glass: {
    backgroundColor: colors.glass,
  },
  tint: {
    backgroundColor: colors.glassTint,
  },
});

const variantPaddings: Record<SurfaceVariant, { padding: number | keyof typeof spacing; paddingBottom?: number | keyof typeof spacing }> = {
  panel: { padding: "sm", paddingBottom: "md" },
  hero: { padding: "md", paddingBottom: "lg" },
  editorial: { padding: "sm", paddingBottom: "md" },
  inset: { padding: "xs", paddingBottom: "sm" },
  quiet: { padding: "sm", paddingBottom: "md" },
};

const variantStyles = StyleSheet.create({
  panel: {
    borderRadius: radii.lg,
  },
  hero: {
    borderRadius: radii.xl,
    ...shadows.card,
  },
  editorial: {
    borderRadius: radii.xl,
    ...shadows.soft,
  },
  inset: {
    borderRadius: radii.md,
  },
  quiet: {
    borderRadius: radii.lg,
    ...shadows.soft,
  },
});

const styles = StyleSheet.create({
  base: {
    width: "100%",
    overflow: "hidden",
  },
  gradientFill: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    width: "100%",
  },
});

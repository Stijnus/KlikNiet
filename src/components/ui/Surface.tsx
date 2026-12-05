import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { radii, spacing, resolveSurfaceSpacing } from "../../theme/tokens";
import { useTheme } from "../../theme/ThemeContext";
import { Box } from "./Layout";

export { resolveSurfaceSpacing } from "../../theme/tokens";

export type SurfaceTone =
  | "default"
  | "quiet"
  | "emphasis"
  | "muted"
  | "accent"
  | "caution"
  | "critical"
  | "glass"
  | "tint";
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
  const { colors } = useTheme();
  const contentStyle = gap === undefined ? styles.content : [styles.content, { gap: resolveSurfaceSpacing(gap) }];
  const toneStyle = {
    backgroundColor: {
      default: colors.surfaceRaised,
      quiet: colors.surfaceQuiet,
      emphasis: colors.surfaceEmphasis,
      muted: colors.surfaceMuted,
      accent: colors.primaryContainer,
      caution: colors.cautionSoft,
      critical: colors.surfaceCritical,
      glass: colors.surfaceRaised,
      tint: colors.primaryContainer,
    }[tone],
  };

  return (
    <Box
      style={[styles.base, { borderColor: colors.borderSoft }, variantStyles[variant], toneStyle, style]}
      padding={padding ?? variantPaddings[variant].padding}
      paddingBottom={variantPaddings[variant].paddingBottom}
    >
      <View style={contentStyle}>{children}</View>
    </Box>
  );
};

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
  },
  editorial: {
    borderRadius: radii.xl,
  },
  inset: {
    borderRadius: radii.md,
  },
  quiet: {
    borderRadius: radii.lg,
  },
});

const styles = StyleSheet.create({
  base: {
    width: "100%",
    overflow: "hidden",
    borderWidth: 1,
  },
  content: {
    width: "100%",
  },
});

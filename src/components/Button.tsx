import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { radii, shadows, spacing, typography } from "../theme/tokens";
import { useTheme } from "../theme/ThemeContext";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "default" | "sm";

type ButtonProps = PropsWithChildren<{
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}>;

const variantStyles = StyleSheet.create({
  primary: {
    overflow: "hidden",
    ...shadows.soft,
  },
});

export function Button({ children, icon, onPress, variant = "primary", size = "default", disabled = false, accessibilityLabel }: ButtonProps) {
  const isSm = size === "sm";
  const { colors, gradients } = useTheme();
  const textColor: Record<ButtonVariant, string> = {
    primary: colors.white,
    secondary: colors.primary,
    ghost: colors.text,
    danger: colors.white,
  };
  const variantBackground: Record<ButtonVariant, object> = {
    primary: variantStyles.primary,
    secondary: { backgroundColor: colors.secondaryContainer },
    ghost: { backgroundColor: colors.surfaceRaised, ...shadows.soft },
    danger: { backgroundColor: colors.tertiaryContainer, ...shadows.soft },
  };

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (typeof children === "string" ? children : undefined)}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {({ pressed }) => {
        const content = (
          <View style={styles.content}>
            {icon ? <Ionicons name={icon} size={isSm ? 16 : 18} color={disabled ? colors.textMuted : textColor[variant]} /> : null}
            <Text style={[styles.label, isSm && styles.labelSm, { color: disabled ? colors.textMuted : textColor[variant] }]}>{children}</Text>
          </View>
        );

        if (variant === "primary") {
          return (
            <LinearGradient
              colors={
                disabled
                  ? [colors.surfaceContainerHigh, colors.surfaceContainerHigh]
                  : pressed
                    ? gradients.primaryPressed
                    : gradients.primary
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[isSm ? styles.baseSm : styles.base, variantStyles.primary]}
            >
              {content}
            </LinearGradient>
          );
        }

        return <View style={[isSm ? styles.baseSm : styles.base, variantBackground[variant]]}>{content}</View>;
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radii.xl,
  },
  base: {
    minHeight: 48,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  baseSm: {
    minHeight: 36,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxs,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  pressed: {
    opacity: 0.96,
  },
  disabled: {
    opacity: 0.72,
  },
  label: {
    ...typography.button,
  },
  labelSm: {
    fontSize: 14,
    lineHeight: 18,
  },
});

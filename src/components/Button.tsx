import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { colors, gradients, radii, shadows, spacing, typography } from "../theme/tokens";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = PropsWithChildren<{
  variant?: ButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}>;

const textColor: Record<ButtonVariant, string> = {
  primary: colors.white,
  secondary: colors.primary,
  ghost: colors.text,
  danger: colors.white,
};

const variantStyles = StyleSheet.create({
  primary: {
    overflow: "hidden",
    ...shadows.soft,
  },
  secondary: {
    backgroundColor: colors.secondaryContainer,
  },
  ghost: {
    backgroundColor: colors.surfaceRaised,
    ...shadows.soft,
  },
  danger: {
    backgroundColor: colors.tertiaryContainer,
    ...shadows.soft,
  },
});

export function Button({ children, icon, onPress, variant = "primary", disabled = false, accessibilityLabel }: ButtonProps) {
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
            {icon ? <Ionicons name={icon} size={18} color={disabled ? colors.textMuted : textColor[variant]} /> : null}
            <Text style={[styles.label, { color: disabled ? colors.textMuted : textColor[variant] }]}>{children}</Text>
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
              style={[styles.base, variantStyles.primary]}
            >
              {content}
            </LinearGradient>
          );
        }

        return <View style={[styles.base, variantStyles[variant]]}>{content}</View>;
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radii.xl,
  },
  base: {
    minHeight: 56,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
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
});

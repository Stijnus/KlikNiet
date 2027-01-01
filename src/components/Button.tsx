import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { iconSizes, opacity, radii, spacing } from "../theme/tokens";
import { useTheme } from "../theme/ThemeContext";
import { Icon, type IconName } from "./Icon";

type ButtonVariant = "primary" | "secondary" | "ghost" | "warn" | "danger";
type ButtonSize = "sm" | "md" | "lg" | "default";

type ButtonProps = PropsWithChildren<{
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconOnly?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}>;

const sizeMap: Record<Exclude<ButtonSize, "default">, { minHeight: number; iconSize: keyof typeof iconSizes; paddingX: number; paddingY: number; labelSize: number; labelLineHeight: number }> = {
  sm: { minHeight: 48, iconSize: "sm", paddingX: spacing.md, paddingY: spacing.xxs, labelSize: 14, labelLineHeight: 19 },
  md: { minHeight: 50, iconSize: "md", paddingX: spacing.lg, paddingY: spacing.xs, labelSize: 15, labelLineHeight: 20 },
  lg: { minHeight: 54, iconSize: "lg", paddingX: spacing.lg, paddingY: spacing.sm, labelSize: 15.5, labelLineHeight: 20 },
};

export function Button({
  children,
  icon,
  iconOnly = false,
  onPress,
  variant = "primary",
  size = "md",
  disabled = false,
  accessibilityLabel,
}: ButtonProps) {
  const resolvedSize = size === "default" ? "md" : size;
  const sizing = sizeMap[resolvedSize];
  const { colors } = useTheme();

  const textColor: Record<ButtonVariant, string> = {
    primary: colors.onPrimary,
    secondary: colors.text,
    ghost: colors.textSoft,
    warn: colors.tertiary,
    danger: colors.onDanger,
  };

  const variantBackground: Record<ButtonVariant, object> = {
    primary: { backgroundColor: colors.primary },
    secondary: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.borderSoft },
    ghost: { backgroundColor: "transparent" },
    warn: { backgroundColor: colors.tertiaryFixed },
    danger: { backgroundColor: colors.danger },
  };

  const containerStyle = iconOnly
    ? {
        minHeight: 48,
        width: 48,
        height: 48,
        borderRadius: radii.pill,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      }
    : {
        minHeight: sizing.minHeight,
        borderRadius: radii.pill,
        paddingHorizontal: sizing.paddingX,
        paddingVertical: sizing.paddingY,
        justifyContent: "center" as const,
      };

  const a11yLabel = accessibilityLabel ?? (typeof children === "string" ? children : undefined);

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.pressable,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {() => {
        const content = (
          <View style={iconOnly ? styles.iconOnlyContent : styles.content}>
            {icon ? (
              <Icon
                name={icon}
                size={sizing.iconSize}
                color={disabled ? colors.textMuted : textColor[variant]}
              />
            ) : null}
            {iconOnly ? null : (
              <Text
                style={[
                  styles.label,
                  { fontSize: sizing.labelSize, lineHeight: sizing.labelLineHeight, color: disabled ? colors.textMuted : textColor[variant] },
                ]}
              >
                {children}
              </Text>
            )}
          </View>
        );

        return (
          <View
            style={[
              containerStyle,
              variantBackground[variant],
              disabled && { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.borderSoft },
            ]}
          >
            {content}
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radii.pill,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  iconOnlyContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: opacity.pressed,
  },
  disabled: {
    opacity: 0.9,
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.1,
    flexShrink: 1,
    textAlign: "center",
  },
});

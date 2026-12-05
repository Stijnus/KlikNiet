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
  sm: { minHeight: 48, iconSize: "sm", paddingX: spacing.sm, paddingY: spacing.xxs, labelSize: 14, labelLineHeight: 20 },
  md: { minHeight: 52, iconSize: "md", paddingX: spacing.md, paddingY: spacing.xs - 2, labelSize: 16, labelLineHeight: 20 },
  lg: { minHeight: 52, iconSize: "lg", paddingX: spacing.lg, paddingY: spacing.sm - 2, labelSize: 16, labelLineHeight: 20 },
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
    secondary: colors.primary,
    ghost: colors.text,
    warn: colors.caution,
    danger: colors.onDanger,
  };

  const variantBackground: Record<ButtonVariant, object> = {
    primary: { backgroundColor: colors.primary },
    secondary: { backgroundColor: colors.primaryContainer },
    ghost: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.borderSoft },
    warn: { backgroundColor: colors.cautionSoft, borderWidth: 1, borderColor: colors.borderSoft },
    danger: { backgroundColor: colors.danger, borderWidth: 1, borderColor: colors.borderSoft },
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
        borderRadius: radii.sm,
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
        iconOnly && { borderRadius: radii.pill },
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

        return <View style={[containerStyle, variantBackground[variant], disabled && { backgroundColor: colors.surfaceContainerHigh }]}>{content}</View>;
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radii.sm,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xxs,
  },
  iconOnlyContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: opacity.pressed,
  },
  disabled: {
    opacity: opacity.disabled,
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.2,
    flexShrink: 1,
    textAlign: "center",
  },
});

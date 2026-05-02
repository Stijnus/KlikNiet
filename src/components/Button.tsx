import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { iconSizes, opacity, radii, shadows, spacing, typography } from "../theme/tokens";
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
  sm: { minHeight: 40, iconSize: "sm", paddingX: spacing.sm, paddingY: spacing.xxs, labelSize: 13, labelLineHeight: 16 },
  md: { minHeight: 44, iconSize: "md", paddingX: spacing.md, paddingY: spacing.xs - 2, labelSize: 16, labelLineHeight: 20 },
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
  const { colors, gradients } = useTheme();

  const textColor: Record<ButtonVariant, string> = {
    primary: colors.textInverse,
    secondary: colors.primary,
    ghost: colors.text,
    warn: colors.caution,
    danger: colors.textInverse,
  };

  const variantBackground: Record<ButtonVariant, object> = {
    primary: variantStyles.primary,
    secondary: { backgroundColor: colors.brandMuted },
    ghost: { backgroundColor: colors.surfaceRaised, ...shadows.soft },
    warn: { backgroundColor: colors.cautionSoft, ...shadows.soft },
    danger: { backgroundColor: colors.tertiaryContainer, ...shadows.soft },
  };

  const containerStyle = iconOnly
    ? {
        minHeight: 40,
        width: 40,
        height: 40,
        borderRadius: radii.pill,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      }
    : {
        minHeight: sizing.minHeight,
        borderRadius: radii.xl,
        paddingHorizontal: sizing.paddingX,
        paddingVertical: sizing.paddingY,
        justifyContent: "center" as const,
      };

  const a11yLabel = accessibilityLabel ?? (typeof children === "string" ? children : undefined);
  const needsHitSlop = resolvedSize === "sm" && !iconOnly;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ disabled }}
      hitSlop={needsHitSlop ? 4 : undefined}
      style={({ pressed }) => [
        styles.pressable,
        iconOnly && { borderRadius: radii.pill },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {({ pressed }) => {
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
              style={[containerStyle, variantStyles.primary]}
            >
              {content}
            </LinearGradient>
          );
        }

        return <View style={[containerStyle, variantBackground[variant]]}>{content}</View>;
      }}
    </Pressable>
  );
}

const variantStyles = StyleSheet.create({
  primary: {
    overflow: "hidden",
    ...shadows.soft,
  },
});

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radii.xl,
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
  },
});

import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { opacity, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { Icon, type IconName } from "./Icon";
import { Meta } from "./ui/Typography";

export type ChipVariant = "default" | "active" | "risk";
export type ChipSize = "sm" | "md";

interface ChipProps {
  label: string;
  variant?: ChipVariant;
  size?: ChipSize;
  icon?: IconName;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { selected?: boolean; disabled?: boolean };
  style?: StyleProp<ViewStyle>;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  variant = "default",
  size = "md",
  icon,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityState,
  style,
}) => {
  const colors = useThemeColors();

  const background = {
    default: colors.surfaceContainerHigh,
    active: colors.primary,
    risk: colors.tertiaryFixed,
  }[variant];

  const labelColor = {
    default: colors.textSoft,
    active: colors.onPrimary,
    risk: colors.onTertiaryFixed,
  }[variant];

  const minHeight = onPress ? 48 : size === "sm" ? 32 : 44;
  const paddingY = size === "sm" ? spacing.xxs : spacing.xs;
  const paddingX = size === "sm" ? spacing.sm : spacing.md;

  const inner = (
    <View
      style={[
        {
          minHeight,
          paddingHorizontal: paddingX,
          paddingVertical: paddingY,
          borderRadius: radii.pill,
          backgroundColor: background,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: spacing.xxs,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size="sm" color={labelColor} /> : null}
      <Meta color={labelColor}>{label}</Meta>
    </View>
  );

  if (!onPress) return inner;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={accessibilityState ?? { selected: variant === "active", disabled }}
      hitSlop={spacing.xs}
      style={({ pressed }) => [
        pressed && { opacity: opacity.pressed },
        disabled && { opacity: opacity.disabled },
      ]}
    >
      {inner}
    </Pressable>
  );
};

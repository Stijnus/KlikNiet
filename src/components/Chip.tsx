import React from "react";
import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { opacity, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { Icon, type IconName } from "./Icon";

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
    default: colors.surfaceRaised,
    active: colors.primary,
    risk: colors.tertiaryFixed,
  }[variant];

  const borderColor = {
    default: colors.borderSoft,
    active: colors.primary,
    risk: colors.tertiaryFixed,
  }[variant];

  const labelColor = {
    default: colors.textSoft,
    active: colors.onPrimary,
    risk: colors.onTertiaryFixed,
  }[variant];

  const minHeight = size === "sm" ? 34 : 38;
  const paddingY = size === "sm" ? 6 : 8;
  const paddingX = size === "sm" ? 13 : 15;

  const inner = (
    <View
      style={[
        {
          minHeight,
          paddingHorizontal: paddingX,
          paddingVertical: paddingY,
          borderRadius: radii.pill,
          backgroundColor: background,
          borderWidth: 1,
          borderColor,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 6,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size="xs" color={labelColor} /> : null}
      <Text
        style={{
          fontFamily: variant === "active" ? "Inter_600SemiBold" : "Inter_500Medium",
          fontSize: size === "sm" ? 12.5 : 13,
          lineHeight: 17,
          color: labelColor,
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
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
      hitSlop={{ top: spacing.xs, bottom: spacing.xs, left: 2, right: 2 }}
      style={({ pressed }) => [
        pressed && { opacity: opacity.pressed },
        disabled && { opacity: opacity.disabled },
      ]}
    >
      {inner}
    </Pressable>
  );
};

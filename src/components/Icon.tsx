import React from "react";
import { Ionicons } from "@expo/vector-icons";
import type { TextStyle } from "react-native";

import { iconSizes, type IconSize } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";

export type IconName = keyof typeof Ionicons.glyphMap;

interface IconProps {
  name: IconName;
  size?: IconSize;
  color?: string;
  style?: TextStyle;
  accessibilityLabel?: string;
}

export const Icon: React.FC<IconProps> = ({
  name,
  size = "md",
  color,
  style,
  accessibilityLabel,
}) => {
  const colors = useThemeColors();
  const resolvedColor = color ?? colors.text;
  return (
    <Ionicons
      name={name}
      size={iconSizes[size]}
      color={resolvedColor}
      style={style}
      accessible={!!accessibilityLabel}
      accessibilityElementsHidden={!accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? "auto" : "no"}
      accessibilityLabel={accessibilityLabel}
    />
  );
};

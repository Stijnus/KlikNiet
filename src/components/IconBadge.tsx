import React from "react";
import { View } from "react-native";

import { iconContainers, radii } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { Icon, type IconName } from "./Icon";
import type { IconSize, IconContainer } from "../theme/tokens";

interface IconBadgeProps {
  icon: IconName;
  size?: IconContainer;
  iconSize?: IconSize;
  background?: string;
  iconColor?: string;
  radius?: number;
  onMuted?: boolean;
}

const ICON_BY_CONTAINER: Record<IconContainer, IconSize> = {
  sm: "xs",
  md: "md",
  lg: "xl",
  xl: "xxl",
};

export const IconBadge: React.FC<IconBadgeProps> = ({
  icon,
  size = "md",
  iconSize,
  background,
  iconColor,
  radius,
  onMuted = false,
}) => {
  const colors = useThemeColors();
  const containerSize = iconContainers[size];
  return (
    <View
      style={{
        width: containerSize,
        height: containerSize,
        borderRadius: radius ?? radii.pill,
        backgroundColor: background ?? (onMuted ? colors.surfaceRaised : colors.surfaceQuiet),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={iconSize ?? ICON_BY_CONTAINER[size]} color={iconColor ?? colors.jade} />
    </View>
  );
};

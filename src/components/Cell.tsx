import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { iconContainers, opacity, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { Icon, type IconName } from "./Icon";
import { Body, Meta } from "./ui/Typography";
import { Row, Stack } from "./ui/Layout";

interface CellProps {
  icon?: IconName;
  iconColor?: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  chevron?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

export const Cell: React.FC<CellProps> = ({
  icon,
  iconColor,
  title,
  subtitle,
  rightSlot,
  onPress,
  style,
  chevron,
  accessibilityLabel,
  accessibilityHint,
}) => {
  const colors = useThemeColors();
  const resolvedIconColor = iconColor ?? colors.primary;

  const content = (
    <Row
      style={[{ paddingVertical: spacing.xs, width: "100%" }, style]}
      gap="sm"
    >
      {icon && (
        <View
          style={{
            width: iconContainers.sm,
            alignItems: "center",
          }}
        >
          <Icon name={icon} size="md" color={resolvedIconColor} />
        </View>
      )}
      <Stack flex={1} gap={2}>
        <Body weight="600">{title}</Body>
        {subtitle && <Meta color={colors.textSoft}>{subtitle}</Meta>}
      </Stack>
      {rightSlot}
      {chevron && <Icon name="chevron-forward" size="sm" color={colors.outline} />}
    </Row>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityHint={accessibilityHint ?? subtitle}
        hitSlop={{ top: 8, bottom: 8, left: 0, right: 0 }}
        style={({ pressed }) => [pressed && { opacity: opacity.pressed }]}
      >
        {content}
      </Pressable>
    );
  }

  return content;
};

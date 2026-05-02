import React from "react";
import { View } from "react-native";

import { iconContainers, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { Icon, type IconName } from "./Icon";
import { Stack } from "./ui/Layout";
import { Surface } from "./ui/Surface";
import { Title, Body } from "./ui/Typography";

interface EmptyStateProps {
  icon: IconName;
  title: string;
  body?: string;
  action?: React.ReactNode;
  tone?: "default" | "quiet" | "emphasis" | "muted" | "caution" | "critical";
  iconColor?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  body,
  action,
  tone = "quiet",
  iconColor,
}) => {
  const colors = useThemeColors();
  const accent = iconColor ?? colors.primary;
  const containerSize = iconContainers.lg;

  return (
    <Surface tone={tone} variant="panel" gap="md">
      <Stack align="center" gap="md" paddingY="md">
        <View
          style={{
            width: containerSize,
            height: containerSize,
            borderRadius: radii.pill,
            backgroundColor: colors.surfaceContainerHighest,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size="xl" color={accent} />
        </View>
        <Title align="center">{title}</Title>
        {body ? (
          <Body align="center" color={colors.textSoft} style={{ maxWidth: 320 }}>
            {body}
          </Body>
        ) : null}
        {action ? <View style={{ marginTop: spacing.xs }}>{action}</View> : null}
      </Stack>
    </Surface>
  );
};

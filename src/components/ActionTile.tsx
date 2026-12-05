import React from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";

import { opacity, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { Icon, type IconName } from "./Icon";
import { Box, Row, Stack } from "./ui/Layout";
import { Title, Meta } from "./ui/Typography";

type ActionTileTone = "default" | "quiet" | "caution";

interface ActionTileProps {
  icon: IconName;
  title: string;
  description?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  tone?: ActionTileTone;
  /** @deprecated use tone="quiet" */
  muted?: boolean;
  /** @deprecated use tone="caution" */
  warning?: boolean;
  accessibilityLabel: string;
}

export const ActionTile: React.FC<ActionTileProps> = ({
  icon,
  title,
  description,
  onPress,
  style,
  compact = false,
  tone,
  muted,
  warning,
  accessibilityLabel,
}) => {
  const colors = useThemeColors();
  const resolvedTone: ActionTileTone = tone ?? (warning ? "caution" : muted ? "quiet" : "default");

  const background = {
    default: colors.surfaceRaised,
    quiet: colors.surfaceContainerLow,
    caution: colors.suspiciousTint,
  }[resolvedTone];

  const accent = resolvedTone === "caution" ? colors.tertiary : colors.primary;
  const titleColor = resolvedTone === "caution" ? colors.tertiary : colors.text;
  const descriptionColor = resolvedTone === "caution" ? colors.suspiciousMuted : colors.textSoft;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        {
          minHeight: 100,
          borderRadius: radii.md,
          backgroundColor: background,
          borderWidth: 1,
          borderColor: colors.borderSoft,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
        },
        compact && { alignItems: "center", justifyContent: "center" },
        style,
        pressed && { opacity: opacity.pressed },
      ]}
    >
      <Stack gap="sm" align={compact ? "center" : "flex-start"}>
        <Row justify="space-between" style={{ width: "100%" }}>
          <Box
            width={40}
            height={40}
            radius="sm"
            background={resolvedTone === "caution" ? colors.suspiciousSoft : colors.primaryContainer}
            align="center"
            justify="center"
          >
            <Icon name={icon} size="xl" color={accent} />
          </Box>
          {!compact ? <Icon name="chevron-forward" size="sm" color={colors.textSoft} /> : null}
        </Row>
        <Title color={titleColor} align={compact ? "center" : "left"}>
          {title}
        </Title>
        {description ? (
          <Meta color={descriptionColor} align={compact ? "center" : "left"}>
            {description}
          </Meta>
        ) : null}
      </Stack>
    </Pressable>
  );
};

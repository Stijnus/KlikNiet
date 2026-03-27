import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, shadows, spacing, typography } from "../theme/tokens";
import { Surface } from "./ui/Surface";
import { Stack, Row, Box } from "./ui/Layout";
import { Typography, Title, Body, Meta } from "./ui/Typography";

type FlowEntryCardProps = {
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  meta?: string;
  onPress: () => void;
  trailing?: ReactNode;
  title: string;
  variant?: "panel" | "inline";
};

export function FlowEntryCard({
  description,
  icon,
  meta,
  onPress,
  trailing,
  title,
  variant = "panel",
}: FlowEntryCardProps) {
  if (variant === "inline") {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.inlineRow, pressed && styles.inlinePressed]}>
        <Box background={colors.secondaryContainer} radius={radii.pill} width={42} height={42} align="center" justify="center">
          <Ionicons name={icon} size={18} color={colors.primary} />
        </Box>
        <Stack flex={1} gap={2}>
          {meta ? <Label color={colors.secondary}>{meta}</Label> : null}
          <Title>{title}</Title>
          <Meta color={colors.textSoft}>{description}</Meta>
        </Stack>
        {trailing ?? <Ionicons name="arrow-forward" size={18} color={colors.textSoft} />}
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
      <Surface tone="default" variant="panel" padding="md" gap="md">
        <Row justify="space-between">
          <Box background={colors.secondaryContainer} radius={radii.pill} width={48} height={48} align="center" justify="center">
            <Ionicons name={icon} size={20} color={colors.primary} />
          </Box>
          {trailing ?? <Ionicons name="arrow-forward" size={18} color={colors.textSoft} />}
        </Row>

        <Stack gap="xs">
          {meta ? <Label color={colors.secondary}>{meta}</Label> : null}
          <Title>{title}</Title>
          <Body color={colors.textMuted}>{description}</Body>
        </Stack>
      </Surface>
    </Pressable>
  );
}

const Label = ({ children, color }: { children: ReactNode; color?: string }) => (
  <Meta weight="600" color={color} style={{ textTransform: "uppercase", letterSpacing: 0.5 }}>
    {children}
  </Meta>
);

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radii.lg,
  },
  pressed: {
    opacity: 0.94,
  },
  inlineRow: {
    minHeight: 104,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceRaised,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    ...shadows.soft,
  },
  inlinePressed: {
    opacity: 0.9,
  },
});

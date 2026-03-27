import React from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "../theme/tokens";
import { Typography, Body, Meta } from "./ui/Typography";
import { Row, Stack } from "./ui/Layout";

interface CellProps {
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  chevron?: boolean;
}

export const Cell: React.FC<CellProps> = ({
  icon,
  iconColor = colors.primary,
  title,
  subtitle,
  rightSlot,
  onPress,
  style,
  chevron,
}) => {
  const content = (
    <Row style={[styles.cell, style]} gap="sm">
      {icon && (
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={18} color={iconColor} />
        </View>
      )}
      <Stack flex={1} gap={2}>
        <Body weight="600">{title}</Body>
        {subtitle && <Meta color={colors.textSoft}>{subtitle}</Meta>}
      </Stack>
      {rightSlot}
      {chevron && <Ionicons name="chevron-forward" size={16} color={colors.outline} />}
    </Row>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  cell: {
    paddingVertical: spacing.xs,
    width: "100%",
  },
  iconWrap: {
    width: 32,
    alignItems: "center",
  },
  pressed: {
    opacity: 0.7,
  },
});

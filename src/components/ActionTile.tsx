import React from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii, spacing } from "../theme/tokens";
import { Typography, Title, Meta } from "./ui/Typography";
import { Stack, Row } from "./ui/Layout";

interface ActionTileProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  muted?: boolean;
  warning?: boolean;
}

export const ActionTile: React.FC<ActionTileProps> = ({
  icon,
  title,
  description,
  onPress,
  style,
  compact = false,
  muted = false,
  warning = false,
}) => {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        muted && styles.tileMuted,
        warning && styles.tileWarning,
        compact && styles.tileCompact,
        style,
        pressed && styles.tilePressed,
      ]}
    >
      <Ionicons
        name={icon}
        size={compact ? 24 : 26}
        color={warning ? colors.tertiary : colors.primary}
        style={styles.tileIcon}
      />
      <Title color={warning ? colors.tertiary : colors.text} align={compact ? "center" : "left"}>
        {title}
      </Title>
      {description ? (
        <Meta color={warning ? "rgba(146, 0, 40, 0.65)" : colors.textSoft} align={compact ? "center" : "left"} style={styles.description}>
          {description}
        </Meta>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tile: {
    minHeight: 120,
    borderRadius: 28,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  tileMuted: {
    backgroundColor: colors.surfaceContainerLow,
  },
  tileWarning: {
    backgroundColor: "rgba(146, 0, 40, 0.05)",
  },
  tileCompact: {
    alignItems: "center",
    justifyContent: "center",
  },
  tilePressed: {
    opacity: 0.88,
  },
  tileIcon: {
    marginBottom: 14,
  },
  description: {
    marginTop: 4,
  },
});

import React from "react";
import { StyleSheet, Text, type StyleProp, type TextStyle } from "react-native";

import { useThemeColors } from "../theme/ThemeContext";

type EditorialHeadingProps = {
  children: string;
  size?: "md" | "lg";
  italicColor?: string;
  color?: string;
  style?: StyleProp<TextStyle>;
  accessibilityRole?: "header" | "none" | "text";
};

function splitTrailingWord(text: string): [string, string | null] {
  const trimmed = text.trim();
  const lastSpace = trimmed.lastIndexOf(" ");
  if (lastSpace <= 0) return [trimmed, null];
  return [trimmed.slice(0, lastSpace + 1), trimmed.slice(lastSpace + 1)];
}

export function EditorialHeading({
  children,
  size = "lg",
  italicColor,
  color,
  style,
  accessibilityRole = "header",
}: EditorialHeadingProps) {
  const colors = useThemeColors();
  const [leading, trailing] = splitTrailingWord(children);
  const resolvedSize = size === "md" ? 22 : 28;
  const resolvedLine = size === "md" ? 27 : 33;
  const resolvedItalicSize = size === "md" ? 24 : 30;

  return (
    <Text
      accessibilityRole={accessibilityRole}
      style={[
        styles.base,
        {
          fontSize: resolvedSize,
          lineHeight: resolvedLine,
          color: color ?? colors.text,
        },
        style,
      ]}
    >
      {leading}
      {trailing ? (
        <Text
          style={[
            styles.italic,
            {
              fontSize: resolvedItalicSize,
              lineHeight: resolvedLine,
              color: italicColor ?? colors.jade,
            },
          ]}
        >
          {trailing}
        </Text>
      ) : null}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: "PublicSans_400Regular",
    letterSpacing: -0.65,
  },
  italic: {
    fontFamily: "Newsreader_400Regular_Italic",
    letterSpacing: -0.45,
  },
});

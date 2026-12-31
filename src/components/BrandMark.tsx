import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../theme/ThemeContext";

type BrandMarkProps = {
  size?: number;
  label?: string;
  showLabel?: boolean;
};

export function BrandMark({ size = 28, label = "KlikNiet", showLabel = true }: BrandMarkProps) {
  const { colors, isDark } = useTheme();
  const tileBg = isDark ? colors.mint : colors.pineDark;
  const letterColor = isDark ? colors.pineDark : colors.white;
  const dotColor = isDark ? colors.pineDark : colors.mint;
  const dotSize = Math.max(4, Math.round(size * 0.19));
  const dotOffset = Math.max(4, Math.round(size * 0.16));

  return (
    <View style={styles.row}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: tileBg,
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <Text
          style={{
            fontFamily: "PublicSans_700Bold",
            fontSize: Math.round(size * 0.58),
            lineHeight: Math.round(size * 0.68),
            color: letterColor,
            marginRight: 1,
          }}
        >
          K
        </Text>
        <View
          style={{
            position: "absolute",
            top: dotOffset,
            right: dotOffset,
            width: dotSize,
            height: dotSize,
            borderRadius: 999,
            backgroundColor: dotColor,
          }}
        />
      </View>
      {showLabel ? (
        label === "KlikNiet" ? (
          <Text style={styles.wordmark}>
            <Text style={[styles.wordmarkKlik, { color: colors.text }]}>Klik</Text>
            <Text style={[styles.wordmarkNiet, { color: colors.jade }]}>Niet</Text>
          </Text>
        ) : (
          <Text style={[styles.wordmarkCustom, { color: colors.text }]}>{label}</Text>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  wordmark: {
    fontSize: 17.5,
    lineHeight: 22,
  },
  wordmarkKlik: {
    fontFamily: "PublicSans_700Bold",
    letterSpacing: -0.45,
  },
  wordmarkNiet: {
    fontFamily: "PublicSans_400Regular",
    letterSpacing: -0.35,
  },
  wordmarkCustom: {
    fontFamily: "PublicSans_600SemiBold",
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.35,
  },
});

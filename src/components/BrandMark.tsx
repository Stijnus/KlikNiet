import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { Icon } from "./Icon";

type BrandMarkProps = {
  size?: number;
  label?: string;
  showLabel?: boolean;
};

export function BrandMark({ size = 26, label = "KlikNiet", showLabel = true }: BrandMarkProps) {
  const { colors, isDark } = useTheme();
  const circleBg = isDark ? colors.mint : colors.pineDark;
  const checkColor = isDark ? colors.pineDark : colors.white;

  return (
    <View style={styles.row}>
      <View style={{ width: size + 4, height: size, justifyContent: "center" }}>
        <View
          style={{
            position: "absolute",
            left: 0,
            width: size * 0.86,
            height: size * 0.86,
            borderRadius: size,
            backgroundColor: colors.coral,
            opacity: 0.92,
          }}
        />
        <View
          style={{
            marginLeft: 4,
            width: size,
            height: size,
            borderRadius: size,
            backgroundColor: circleBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="checkmark" size="xs" color={checkColor} />
        </View>
      </View>
      {showLabel ? (
        <Text style={[styles.wordmark, { color: colors.text }]}>{label}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  wordmark: {
    fontFamily: "PublicSans_600SemiBold",
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.35,
  },
});

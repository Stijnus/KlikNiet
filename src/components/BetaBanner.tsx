import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { Icon } from "./Icon";
import { useConfig } from "../state/ConfigContext";
import { getReleaseChannelInfo } from "../services/beta-channel";
import { useThemeColors } from "../theme/ThemeContext";
import { opacity, radii, spacing } from "../theme/tokens";
import { useT } from "../i18n/index";

type BetaBannerProps = {
  onPress?: () => void;
};

export function BetaBanner({ onPress }: BetaBannerProps) {
  const colors = useThemeColors();
  const config = useConfig();
  const t = useT();
  const info = getReleaseChannelInfo(config.releaseChannel);

  if (info.channel !== "beta") {
    return null;
  }

  return (
    <Pressable
      onPress={onPress ?? (() => router.navigate("/settings"))}
      accessibilityRole="button"
      accessibilityLabel={t("betaBanner.a11y")}
      style={({ pressed }) => [
        styles.banner,
        { backgroundColor: colors.pineDark, borderWidth: 1, borderColor: colors.borderSoft },
        pressed && { opacity: opacity.pressed },
      ]}
    >
      <View style={styles.left}>
        <View style={[styles.dot, { backgroundColor: colors.mint }]} />
        <Text style={[styles.label, { color: colors.white }]} numberOfLines={1}>
          {t("betaBanner.label")}
        </Text>
      </View>
      <View style={styles.action}>
        <Text style={[styles.actionText, { color: colors.mint }]}>
          {t("betaBanner.action")}
        </Text>
        <Icon name="chevron-forward" size="xs" color={colors.mint} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    lineHeight: 16,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
  },
  actionText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
});

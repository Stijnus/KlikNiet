import { StyleSheet, Text, View, Pressable } from "react-native";

import { minTouchTarget, opacity, radii, spacing, typography } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { useT } from "../i18n/index";
import { Icon } from "./Icon";

type TopBarProps = {
  onBack?: () => void;
  onProfile?: () => void;
  onNotifications?: () => void;
  unreadCount?: number;
};

const SIDE_SLOT_WIDTH = minTouchTarget;
const AVATAR_SIZE = minTouchTarget;
const DOT_SIZE = spacing.xs;

export function TopBar({ onBack, onProfile, onNotifications, unreadCount = 0 }: TopBarProps) {
  const colors = useThemeColors();
  const t = useT();
  return (
    <View style={styles.container}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [styles.backButton, pressed && { opacity: opacity.pressed }]}
            accessibilityRole="button"
            accessibilityLabel={t("components.topBar.back")}
            hitSlop={spacing.xs}
          >
            <Icon name="chevron-back" size="lg" color={colors.primary} />
          </Pressable>
        ) : onProfile ? (
          <Pressable
            onPress={onProfile}
            style={({ pressed }) => [styles.avatar, { backgroundColor: colors.surfaceQuiet }, pressed && { opacity: opacity.pressed }]}
            accessibilityRole="button"
            accessibilityLabel={t("components.topBar.settings")}
            hitSlop={spacing.xs}
          >
            <Icon name="person" size="lg" color={colors.primary} />
          </Pressable>
        ) : (
          <View style={styles.avatar} />
        )}
      </View>
      <View style={styles.center}>
        <Text style={[styles.brand, { color: colors.primary }]}>KlikNiet</Text>
      </View>
      {onNotifications ? (
        <Pressable
          onPress={onNotifications}
          style={({ pressed }) => [styles.sideRight, pressed && { opacity: opacity.pressed }]}
          accessibilityRole="button"
          accessibilityLabel={unreadCount > 0 ? t("components.topBar.alerts.unread", { count: unreadCount }) : t("components.topBar.alerts.label")}
          hitSlop={spacing.xs}
        >
          <Icon name="notifications" size="md" color={colors.primary} />
          {unreadCount > 0 ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
        </Pressable>
      ) : (
        <View style={styles.sideRight} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: minTouchTarget,
  },
  side: {
    width: SIDE_SLOT_WIDTH,
    alignItems: "flex-start",
  },
  center: {
    flex: 1,
    alignItems: "center",
  },
  sideRight: {
    width: SIDE_SLOT_WIDTH,
    minHeight: minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  backButton: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    ...typography.label,
    fontFamily: "PublicSans_700Bold",
  },
  dot: {
    position: "absolute",
    top: spacing.xxs,
    right: spacing.xs,
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radii.pill,
  },
});

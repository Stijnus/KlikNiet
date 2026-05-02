import { StyleSheet, Text, View, Pressable } from "react-native";

import { iconContainers, radii, spacing, typography } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { useT } from "../i18n/index";
import { Icon } from "./Icon";

type TopBarProps = {
  onBack?: () => void;
  onProfile?: () => void;
  onNotifications?: () => void;
  unreadCount?: number;
};

const SIDE_SLOT_WIDTH = iconContainers.md;
const AVATAR_SIZE = iconContainers.sm;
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
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={t("components.topBar.back")}
            hitSlop={spacing.xs}
          >
            <Icon name="chevron-back" size="lg" color={colors.primary} />
          </Pressable>
        ) : onProfile ? (
          <Pressable
            onPress={onProfile}
            style={[styles.avatar, { backgroundColor: colors.surfaceContainerHighest }]}
            accessibilityRole="button"
            accessibilityLabel={t("components.topBar.settings")}
            hitSlop={spacing.xs}
          >
            <Icon name="person" size="xs" color={colors.primary} />
          </Pressable>
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.surfaceContainerHighest }]}>
            <Icon name="person" size="xs" color={colors.primary} />
          </View>
        )}
      </View>
      <View style={styles.center}>
        <Text style={[styles.brand, { color: colors.primary }]}>KlikNiet</Text>
      </View>
      {onNotifications ? (
        <Pressable
          onPress={onNotifications}
          style={styles.sideRight}
          accessibilityRole="button"
          accessibilityLabel={unreadCount > 0 ? t("components.topBar.alerts.unread", { count: unreadCount }) : t("components.topBar.alerts.label")}
          hitSlop={spacing.xs}
        >
          <Icon name="notifications" size="md" color={colors.primary} />
          {unreadCount > 0 ? <View style={[styles.dot, { backgroundColor: colors.tertiary }]} /> : null}
        </Pressable>
      ) : (
        <View style={styles.sideRight}>
          <Icon
            name="notifications"
            size="md"
            color={colors.primary}
            accessibilityLabel={unreadCount > 0 ? t("components.topBar.alerts.unread", { count: unreadCount }) : t("components.topBar.alerts.label")}
          />
          {unreadCount > 0 ? <View style={[styles.dot, { backgroundColor: colors.tertiary }]} /> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: iconContainers.md,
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
    alignItems: "flex-end",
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
    right: 0,
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radii.pill,
  },
});

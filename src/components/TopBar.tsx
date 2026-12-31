import type { ReactNode } from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";

import { minTouchTarget, opacity, radii, spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { useT } from "../i18n/index";
import { BrandMark } from "./BrandMark";
import { Icon } from "./Icon";

type TopBarProps = {
  onBack?: () => void;
  onProfile?: () => void;
  onNotifications?: () => void;
  unreadCount?: number;
  rightSlot?: ReactNode;
  rightLabel?: string;
  onRightLabel?: () => void;
  helpLabel?: string;
  onHelp?: () => void;
};

const SIDE_SLOT_WIDTH = minTouchTarget;
const DOT_SIZE = 7;

export function TopBar({
  onBack,
  onProfile,
  onNotifications,
  unreadCount = 0,
  rightSlot,
  rightLabel,
  onRightLabel,
  helpLabel,
  onHelp,
}: TopBarProps) {
  const colors = useThemeColors();
  const t = useT();

  const renderRight = () => {
    if (rightSlot) return rightSlot;
    if (onHelp && helpLabel) {
      return (
        <View style={styles.rightRow}>
          {onNotifications ? (
            <Pressable
              onPress={onNotifications}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: opacity.pressed }]}
              accessibilityRole="button"
              accessibilityLabel={
                unreadCount > 0
                  ? t("components.topBar.alerts.unread", { count: unreadCount })
                  : t("components.topBar.alerts.label")
              }
              hitSlop={spacing.xs}
            >
              <Icon name="notifications-outline" size="md" color={colors.text} />
              {unreadCount > 0 ? <View style={[styles.dot, { backgroundColor: colors.coral }]} /> : null}
            </Pressable>
          ) : null}
          {onProfile ? (
            <Pressable
              onPress={onProfile}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: opacity.pressed }]}
              accessibilityRole="button"
              accessibilityLabel={t("components.topBar.settings")}
              hitSlop={spacing.xs}
            >
              <Icon name="person-outline" size="md" color={colors.text} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={onHelp}
            accessibilityRole="button"
            accessibilityLabel={helpLabel}
            hitSlop={spacing.xs}
            style={({ pressed }) => [
              styles.helpPill,
              { backgroundColor: colors.primary },
              pressed && { opacity: opacity.pressed },
            ]}
          >
            <Text style={[styles.helpPillText, { color: colors.onPrimary }]}>{helpLabel}</Text>
          </Pressable>
        </View>
      );
    }
    if (rightLabel) {
      if (onRightLabel) {
        return (
          <Pressable
            onPress={onRightLabel}
            accessibilityRole="button"
            accessibilityLabel={rightLabel}
            hitSlop={spacing.xs}
            style={({ pressed }) => [styles.rightLabelWrap, pressed && { opacity: opacity.pressed }]}
          >
            <Text style={[styles.rightLabel, { color: colors.jade }]}>{rightLabel}</Text>
          </Pressable>
        );
      }
      return (
        <View style={styles.rightLabelWrap}>
          <Text style={[styles.rightLabel, { color: colors.textSoft }]}>{rightLabel}</Text>
        </View>
      );
    }
    if (onNotifications || onProfile) {
      return (
        <View style={styles.rightRow}>
          {onNotifications ? (
            <Pressable
              onPress={onNotifications}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: opacity.pressed }]}
              accessibilityRole="button"
              accessibilityLabel={
                unreadCount > 0
                  ? t("components.topBar.alerts.unread", { count: unreadCount })
                  : t("components.topBar.alerts.label")
              }
              hitSlop={spacing.xs}
            >
              <Icon name="notifications-outline" size="md" color={colors.text} />
              {unreadCount > 0 ? <View style={[styles.dot, { backgroundColor: colors.coral }]} /> : null}
            </Pressable>
          ) : null}
          {onProfile ? (
            <Pressable
              onPress={onProfile}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: opacity.pressed }]}
              accessibilityRole="button"
              accessibilityLabel={t("components.topBar.settings")}
              hitSlop={spacing.xs}
            >
              <Icon name="person-outline" size="md" color={colors.text} />
            </Pressable>
          ) : null}
        </View>
      );
    }
    return null;
  };

  return (
    <View style={styles.container}>
      <View style={styles.left}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [
              styles.backButton,
              { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft },
              pressed && { opacity: opacity.pressed },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t("components.topBar.back")}
            hitSlop={spacing.xs}
          >
            <Icon name="chevron-back" size="md" color={colors.text} />
          </Pressable>
        ) : (
          <BrandMark />
        )}
      </View>
      {onBack ? (
        <View style={styles.center}>
          <BrandMark size={22} />
        </View>
      ) : null}
      <View style={styles.right}>{renderRight()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 40,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
  },
  right: {
    minWidth: SIDE_SLOT_WIDTH,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  rightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  helpPill: {
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  helpPillText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    lineHeight: 16,
  },
  rightLabelWrap: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  rightLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 18,
  },
  dot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radii.pill,
  },
});

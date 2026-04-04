import { StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, spacing, typography } from "../theme/tokens";

type TopBarProps = {
  onBack?: () => void;
  onProfile?: () => void;
  onNotifications?: () => void;
  unreadCount?: number;
};

export function TopBar({ onBack, onProfile, onNotifications, unreadCount = 0 }: TopBarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Terug"
          >
            <Ionicons name="chevron-back" size={20} color={colors.primary} />
          </Pressable>
        ) : onProfile ? (
          <Pressable
            onPress={onProfile}
            style={styles.avatar}
            accessibilityRole="button"
            accessibilityLabel="Naar instellingen"
          >
            <Ionicons name="person" size={14} color={colors.primary} />
          </Pressable>
        ) : (
          <View style={styles.avatar}>
            <Ionicons name="person" size={14} color={colors.primary} />
          </View>
        )}
      </View>
      <View style={styles.center}>
        <Text style={styles.brand}>KlikNiet</Text>
      </View>
      {onNotifications ? (
        <Pressable
          onPress={onNotifications}
          style={styles.sideRight}
          accessibilityRole="button"
          accessibilityLabel={unreadCount > 0 ? `${unreadCount} ongelezen meldingen` : "Meldingen"}
        >
          <Ionicons name="notifications" size={16} color={colors.primary} />
          {unreadCount > 0 ? <View style={styles.dot} /> : null}
        </Pressable>
      ) : (
        <View style={styles.sideRight}>
          <Ionicons
            name="notifications"
            size={16}
            color={colors.primary}
            accessibilityLabel={unreadCount > 0 ? `${unreadCount} ongelezen meldingen` : "Meldingen"}
          />
          {unreadCount > 0 ? <View style={styles.dot} /> : null}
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
    minHeight: 32,
  },
  side: {
    width: 32,
    alignItems: "flex-start",
  },
  center: {
    flex: 1,
    alignItems: "center",
  },
  sideRight: {
    width: 32,
    alignItems: "flex-end",
    justifyContent: "center",
    position: "relative",
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHighest,
    alignItems: "center",
    justifyContent: "center",
  },
  backButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    ...typography.label,
    color: colors.primary,
    fontFamily: "PublicSans_700Bold",
  },
  dot: {
    position: "absolute",
    top: 5,
    right: 0,
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiary,
  },
});

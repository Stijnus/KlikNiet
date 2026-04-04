import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StyleSheet, Text, View, Platform } from "react-native";

import { colors, layout, radii, shadows, spacing, typography } from "../../src/theme/tokens";
import { t } from "../../src/i18n/index";

function TabIcon({
  color,
  focused,
  name,
}: {
  color: string;
  focused: boolean;
  name: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Ionicons
      name={name}
      size={20}
      color={color}
      style={{
        opacity: focused ? 1 : 0.65,
      }}
    />
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSoft,
        tabBarStyle: {
          position: "absolute",
          left: spacing.lg,
          right: spacing.lg,
          bottom: spacing.lg,
          height: 64,
          backgroundColor: colors.glassStrong,
          borderTopWidth: 0,
          borderRadius: radii.xxl,
          ...shadows.soft,
          ...Platform.select({
            ios: {
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
            },
          }),
        },
        tabBarItemStyle: {
          height: 64,
          paddingTop: 0,
        },
        sceneStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarAccessibilityLabel: "Home tabblad",
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "home" : "home-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>Home</Text>}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: "Alerts",
          tabBarAccessibilityLabel: t("tab.a11y.alerts"),
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "shield-checkmark" : "shield-checkmark-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>{t("tab.alerts")}</Text>}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="nood"
        options={{
          title: "Nood",
          tabBarAccessibilityLabel: "Nood en hulp tabblad",
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "medical" : "medical-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>{t("tab.help")}</Text>}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profiel"
        options={{
          title: "Profiel",
          tabBarAccessibilityLabel: t("tab.a11y.profile"),
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "person" : "person-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>{t("tab.profile")}</Text>}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: spacing.xs,
  },
  activePill: {
    height: 64,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingTop: spacing.xs,
  },
  activeLabel: {
    ...typography.meta,
    fontSize: 10,
    color: colors.primary,
    fontFamily: "Inter_600SemiBold",
  },
});

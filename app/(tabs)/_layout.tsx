import { Tabs } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";

import { Icon } from "../../src/components/Icon";
import { iconSizes, layout, radii, shadows, spacing, typography } from "../../src/theme/tokens";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { useT } from "../../src/i18n/index";

const TAB_BAR_HEIGHT = layout.tabBarHeight;

export default function TabLayout() {
  const colors = useThemeColors();
  const t = useT();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSoft,
        tabBarLabelStyle: {
          ...typography.meta,
          fontFamily: "Inter_600SemiBold",
          fontSize: 10,
          marginTop: 2,
        },
        tabBarStyle: {
          position: "absolute",
          left: spacing.lg,
          right: spacing.lg,
          bottom: spacing.lg,
          height: TAB_BAR_HEIGHT,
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
          height: TAB_BAR_HEIGHT,
          paddingTop: spacing.xs,
          paddingBottom: spacing.xs,
        },
        sceneStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tab.home"),
          tabBarAccessibilityLabel: t("tab.homeA11y"),
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWrap}>
              <Icon
                name={focused ? "home" : "home-outline"}
                size="lg"
                color={color}
                style={!focused ? { opacity: 0.65 } : undefined}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: t("tab.alerts"),
          tabBarAccessibilityLabel: t("tab.a11y.alerts"),
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWrap}>
              <Icon
                name={focused ? "shield-checkmark" : "shield-checkmark-outline"}
                size="lg"
                color={color}
                style={!focused ? { opacity: 0.65 } : undefined}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="nood"
        options={{
          title: t("tab.nood"),
          tabBarAccessibilityLabel: t("tab.noodA11y"),
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWrap}>
              <Icon
                name={focused ? "medical" : "medical-outline"}
                size="lg"
                color={color}
                style={!focused ? { opacity: 0.65 } : undefined}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tab.settings"),
          tabBarAccessibilityLabel: t("tab.a11y.settings"),
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWrap}>
              <Icon
                name={focused ? "settings" : "settings-outline"}
                size="lg"
                color={color}
                style={!focused ? { opacity: 0.65 } : undefined}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profiel"
        options={{
          title: t("tab.profile"),
          tabBarAccessibilityLabel: t("tab.a11y.profile"),
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWrap}>
              <Icon
                name={focused ? "person" : "person-outline"}
                size="lg"
                color={color}
                style={!focused ? { opacity: 0.65 } : undefined}
              />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: iconSizes.xl + spacing.xs,
    height: iconSizes.xl + spacing.xs,
    alignItems: "center",
    justifyContent: "center",
  },
});

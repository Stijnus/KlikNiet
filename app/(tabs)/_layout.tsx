import { Tabs } from "expo-router";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "../../src/components/Icon";
import { iconSizes, layout, minTouchTarget, spacing, typography } from "../../src/theme/tokens";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { useT } from "../../src/i18n/index";

const TAB_BAR_HEIGHT = layout.tabBarHeight;

export default function TabLayout() {
  const colors = useThemeColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarLabelPosition: "below-icon",
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSoft,
        tabBarLabel: ({ color, children }) => (
          <Text style={[styles.tabLabel, { color }]}>{children}</Text>
        ),
        tabBarStyle: {
          height: TAB_BAR_HEIGHT - 18 + 36 * fontScale + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: colors.surfaceRaised,
          borderTopWidth: 1,
          borderTopColor: colors.borderSoft,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarItemStyle: {
          minHeight: minTouchTarget,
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
            <View style={[styles.iconWrap, focused && { backgroundColor: colors.primaryContainer }]}>
              <Icon
                name={focused ? "home" : "home-outline"}
                size="lg"
                color={color}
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
            <View style={[styles.iconWrap, focused && { backgroundColor: colors.primaryContainer }]}>
              <Icon
                name={focused ? "notifications" : "notifications-outline"}
                size="lg"
                color={color}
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
            <View style={[styles.iconWrap, focused && { backgroundColor: colors.primaryContainer }]}>
              <Icon
                name={focused ? "help-buoy" : "help-buoy-outline"}
                size="lg"
                color={color}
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
            <View style={[styles.iconWrap, focused && { backgroundColor: colors.primaryContainer }]}>
              <Icon
                name={focused ? "settings" : "settings-outline"}
                size="lg"
                color={color}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profiel"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    ...typography.meta,
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0,
    textAlign: "center",
    maxWidth: "100%",
    minHeight: 36,
    marginTop: 2,
  },
  iconWrap: {
    width: iconSizes.xl + spacing.lg,
    height: iconSizes.xl + spacing.xs,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});

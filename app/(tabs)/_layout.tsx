import { Tabs } from "expo-router";
import { StyleSheet, Text, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "../../src/components/Icon";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { useT } from "../../src/i18n/index";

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
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabel: ({ color, focused, children }) => (
          <Text
            numberOfLines={1}
            style={[
              styles.tabLabel,
              {
                color,
                fontFamily: focused ? "Inter_600SemiBold" : "Inter_500Medium",
              },
            ]}
          >
            {children}
          </Text>
        ),
        tabBarStyle: {
          height: 72 + 14 * Math.max(fontScale - 1, 0) + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 6),
          backgroundColor: colors.surfaceRaised,
          borderTopWidth: 1,
          borderTopColor: colors.borderSoft,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarItemStyle: {
          paddingTop: 4,
          paddingBottom: 4,
          justifyContent: "center",
          alignItems: "center",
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
            <Icon
              name={focused ? "home" : "home-outline"}
              size="lg"
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: t("tab.alerts"),
          tabBarAccessibilityLabel: t("tab.a11y.alerts"),
          tabBarIcon: ({ color, focused }) => (
            <Icon
              name={focused ? "notifications" : "notifications-outline"}
              size="lg"
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="nood"
        options={{
          title: t("tab.nood"),
          tabBarAccessibilityLabel: t("tab.noodA11y"),
          tabBarIcon: ({ color, focused }) => (
            <Icon
              name={focused ? "help-buoy" : "help-buoy-outline"}
              size="lg"
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tab.settings"),
          tabBarAccessibilityLabel: t("tab.a11y.settings"),
          tabBarIcon: ({ color, focused }) => (
            <Icon
              name={focused ? "settings" : "settings-outline"}
              size="lg"
              color={color}
            />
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
    fontSize: 11,
    lineHeight: 15,
    minHeight: 15,
    flexShrink: 0,
    letterSpacing: 0,
    textAlign: "center",
    maxWidth: "100%",
  },
});

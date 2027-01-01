import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";

import { getCountryProfile } from "../domain/country";
import { useT } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";
import { useConfig } from "../state/ConfigContext";
import { useThemeColors } from "../theme/ThemeContext";
import { opacity } from "../theme/tokens";

function formatShortEmergencyLine(label: string, fallbackPhone?: string): string {
  const paren = label.match(/^(.*?)\s*\(([+\d\s]+)\)\s*$/);
  if (paren) {
    const cleanName = paren[1].replace(/^Bel\s+/i, "").trim();
    return `${cleanName} · ${paren[2].trim()}`;
  }
  const colon = label.match(/^(.*?):\s*([+\d\s]+)$/);
  if (colon) {
    return `${colon[1].trim()} · ${colon[2].trim()}`;
  }
  if (fallbackPhone) {
    return `${label.replace(/^Bel\s+/i, "").trim()} · ${fallbackPhone}`;
  }
  return label;
}

export function EmergencyUtilityBar() {
  const colors = useThemeColors();
  const config = useConfig();
  const t = useT();
  const profile = getCountryProfile(config.country);
  const primaryPhoneContact = profile.emergencyContacts.find((c) => c.kind === "phone");

  const label = primaryPhoneContact
    ? formatShortEmergencyLine(
        t(primaryPhoneContact.label as TranslationKey),
        primaryPhoneContact.href.replace(/^tel:/i, ""),
      )
    : t("home.tile.emergency.title");

  const handlePress = () => {
    if (primaryPhoneContact?.href) {
      void Linking.openURL(primaryPhoneContact.href).catch(() => {});
      return;
    }
    router.navigate("/nood");
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.bar,
        { backgroundColor: colors.pineDark },
        pressed && { opacity: opacity.pressed },
      ]}
    >
      <View style={styles.inner}>
        <Text style={[styles.text, { color: colors.onPineDark }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 32,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 5,
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontFamily: "Inter_500Medium",
    fontSize: 11.5,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
});

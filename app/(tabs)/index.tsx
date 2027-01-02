import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { AlertCard } from "../../src/components/AlertCard";
import { BetaBanner } from "../../src/components/BetaBanner";
import { EmergencyUtilityBar } from "../../src/components/EmergencyUtilityBar";
import { EmptyState } from "../../src/components/EmptyState";
import { Icon, type IconName } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo, subscribeToAlerts } from "../../src/repositories/alerts";
import { countUnreadAlerts, getAlertsLastSeen } from "../../src/repositories/alert-read-state";
import { matchesNotificationPreferences } from "../../src/services/alert-notification-matching";
import { classifyScanInput } from "../../src/services/input-classifier";
import { useAppState } from "../../src/state/app-state";
import { useConfig } from "../../src/state/ConfigContext";
import { useNotificationPreferences } from "../../src/state/NotificationPreferencesContext";
import { layout, opacity, radii, shadows, spacing } from "../../src/theme/tokens";
import { useTheme } from "../../src/theme/ThemeContext";
import { Row, Stack } from "../../src/components/ui/Layout";
import { Body, Label } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useLocale, useT } from "../../src/i18n/index";
import { getCountryProfile } from "../../src/domain/country";
import type { AlertItem } from "../../src/domain/scan";

function webHeroWash(isDark: boolean): ViewStyle {
  if (Platform.OS !== "web") return {};
  if (isDark) {
    return {
      backgroundImage:
        "radial-gradient(circle at 12% 18%, rgba(46,230,160,0.22) 0%, rgba(46,230,160,0) 58%), radial-gradient(circle at 92% 24%, rgba(255,138,91,0.2) 0%, rgba(255,138,91,0) 56%), linear-gradient(180deg, rgba(6,26,23,0) 52%, #061A17 100%)",
    } as unknown as ViewStyle;
  }
  return {
    backgroundImage:
      "radial-gradient(circle at 12% 18%, rgba(154,222,195,0.92) 0%, rgba(154,222,195,0) 58%), radial-gradient(circle at 92% 24%, rgba(244,169,134,0.85) 0%, rgba(244,169,134,0) 56%), linear-gradient(180deg, rgba(237,243,239,0) 58%, #EDF3EF 100%)",
  } as unknown as ViewStyle;
}

type ChannelPill = {
  id: string;
  icon: IconName;
  titleKey:
    | "home.tile.message.title"
    | "home.tile.phone.title"
    | "home.tile.qr.title"
    | "home.tile.screenshot.title"
    | "home.tile.emailHeader.title";
  a11yKey:
    | "home.tile.message.a11y"
    | "home.tile.phone.a11y"
    | "home.tile.qr.a11y"
    | "home.tile.screenshot.a11y"
    | "home.tile.emailHeader.a11y";
  route: "/message-check" | "/number-check" | "/qr-check" | "/screenshot-check" | "/email-header-check";
};

const CHANNELS: ChannelPill[] = [
  { id: "message", icon: "chatbubble-outline", titleKey: "home.tile.message.title", a11yKey: "home.tile.message.a11y", route: "/message-check" },
  { id: "phone", icon: "call-outline", titleKey: "home.tile.phone.title", a11yKey: "home.tile.phone.a11y", route: "/number-check" },
  { id: "qr", icon: "qr-code-outline", titleKey: "home.tile.qr.title", a11yKey: "home.tile.qr.a11y", route: "/qr-check" },
  { id: "screenshot", icon: "image-outline", titleKey: "home.tile.screenshot.title", a11yKey: "home.tile.screenshot.a11y", route: "/screenshot-check" },
  { id: "email", icon: "mail-outline", titleKey: "home.tile.emailHeader.title", a11yKey: "home.tile.emailHeader.a11y", route: "/email-header-check" },
];

export default function HomeScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [alertsLoaded, setAlertsLoaded] = useState(false);
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(null);
  const [quickInput, setQuickInput] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const { colors, gradients, isDark } = useTheme();
  const { setLinkInput, setPhoneNumber, setMessageInput, setMessageSource, setEmailHeaderInput } = useAppState();
  const config = useConfig();
  const { preferences: notificationPreferences } = useNotificationPreferences();
  const locale = useLocale();
  const t = useT();
  const countryProfile = getCountryProfile(config.country);
  const universalEnabled = config.featureFlags.enableUniversalInput;
  const detectedInput = universalEnabled && quickInput.trim() ? classifyScanInput(quickInput) : null;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = () => {
        void Promise.all([
          alertRepo.getAlerts(config.country, locale),
          getAlertsLastSeen(config.country),
        ])
          .then(([items, seen]) => {
            if (active) {
              setAlerts(items);
              setLastSeenAt(seen);
            }
          })
          .catch(() => {})
          .finally(() => {
            if (active) setAlertsLoaded(true);
          });
      };
      refresh();
      const unsubscribe = subscribeToAlerts(config.country, refresh);
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => {
        active = false;
        unsubscribe();
        subscription.remove();
      };
    }, [config.country, locale]),
  );

  const notificationAlerts = notificationPreferences.enabled
    ? alerts.filter((alert) => matchesNotificationPreferences(alert, notificationPreferences))
    : alerts;
  const unreadCount = countUnreadAlerts(notificationAlerts, lastSeenAt);
  const hasAlerts = alerts.length > 0;

  const handleQuickCheck = () => {
    const trimmed = quickInput.trim();
    if (!trimmed) {
      router.push("/link-check");
      return;
    }
    setQuickInput("");
    if (!universalEnabled) {
      setLinkInput(trimmed);
      router.push("/link-check");
      return;
    }
    const classified = classifyScanInput(trimmed);
    switch (classified.kind) {
      case "link":
        setLinkInput(classified.value);
        router.push("/link-check");
        break;
      case "phone":
        setPhoneNumber(classified.value);
        router.push("/number-check");
        break;
      case "email-header":
      case "eml":
        setEmailHeaderInput(trimmed);
        router.push("/email-header-check");
        break;
      case "whatsapp-export":
        setMessageSource("whatsapp");
        setMessageInput(classified.combinedBody, "whatsapp");
        router.push("/message-check");
        break;
      case "message":
        setMessageSource(classified.suggestedSource);
        setMessageInput(classified.value, classified.suggestedSource);
        router.push("/message-check");
        break;
    }
  };

  const handleQuickPaste = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text.trim()) {
        setQuickInput(text.trim());
      }
    } catch {
      // ignore clipboard read failure
    }
  };

  const detectedLabel = detectedInput
    ? t(`home.universal.detected.${detectedInput.kind}` as Parameters<typeof t>[0])
    : null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.pineDark }]} edges={["top", "left", "right"]}>
      <EmergencyUtilityBar />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Atmospheric Mint & Peach Hero Wash */}
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroWash, webHeroWash(isDark)]}
        >
          <TopBar
            onProfile={() => router.navigate("/profiel")}
            onNotifications={() => router.navigate("/alerts")}
            unreadCount={unreadCount}
            helpLabel={t("tab.nood")}
            onHelp={() => router.navigate("/nood")}
          />

          <BetaBanner />

          <View style={styles.heroHeadlineWrap}>
            <Text style={[styles.heroSans, { color: colors.text }]}>{t("home.display.line1")}</Text>
            <Text style={[styles.heroItalic, { color: colors.text }]}>{t("home.display.line2")}</Text>
          </View>

          <Text style={[styles.heroSub, { color: colors.textSoft }]}>{t("home.card.description")}</Text>

          <View
            style={[
              styles.searchPill,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: searchFocused ? colors.primary : isDark ? colors.borderSoft : "transparent",
                borderWidth: searchFocused ? 1.5 : isDark ? 1 : 0,
              },
              !isDark && shadows.soft,
            ]}
          >
            <Icon name="search-outline" size="sm" color={searchFocused ? colors.primary : colors.textMuted} />
            <TextInput
              value={quickInput}
              onChangeText={setQuickInput}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder={t(universalEnabled ? "home.universal.placeholder" : "linkCheck.input.placeholder")}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType={universalEnabled ? "default" : "url"}
              returnKeyType="go"
              onSubmitEditing={handleQuickCheck}
              accessibilityLabel={t("home.title")}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {quickInput.length > 0 ? (
              <Pressable
                onPress={() => setQuickInput("")}
                accessibilityRole="button"
                accessibilityLabel={t("common.close")}
                hitSlop={spacing.xs}
                style={({ pressed }) => [styles.pasteIconBtn, pressed && { opacity: opacity.pressed }]}
              >
                <Icon name="close-circle" size="sm" color={colors.textMuted} />
              </Pressable>
            ) : universalEnabled ? (
              <Pressable
                onPress={() => { void handleQuickPaste(); }}
                accessibilityRole="button"
                accessibilityLabel={t("home.universal.pasteA11y")}
                hitSlop={spacing.xs}
                style={({ pressed }) => [styles.pasteIconBtn, pressed && { opacity: opacity.pressed }]}
              >
                <Icon name="clipboard-outline" size="sm" color={colors.jade} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={handleQuickCheck}
              accessibilityRole="button"
              accessibilityLabel={t("home.title")}
              style={({ pressed }) => [
                styles.searchBtn,
                { backgroundColor: colors.primary },
                pressed && { opacity: opacity.pressed },
              ]}
            >
              <Text style={[styles.searchBtnText, { color: colors.onPrimary }]}>
                {t("common.analyze")}
              </Text>
            </Pressable>
          </View>
          {detectedLabel ? (
            <View style={styles.detectedRow}>
              <Icon name="sparkles-outline" size="xs" color={colors.jade} />
              <Text style={[styles.detectedText, { color: colors.textSoft }]}>{detectedLabel}</Text>
            </View>
          ) : null}
        </LinearGradient>

        {/* Main Content Body */}
        <View style={styles.body}>
          {config.maintenanceMessage ? (
            <Surface tone="caution" variant="panel" gap="xs">
              <Row gap="xs">
                <Icon name="warning-outline" size="md" color={colors.caution} />
                <Body color={colors.caution}>{config.maintenanceMessage}</Body>
              </Row>
            </Surface>
          ) : null}

          {/* Tactile Pill Channel Selector */}
          <Stack gap="xs">
            <Label color={colors.textSoft}>{t("home.essentialTools")}</Label>
            <View style={styles.chipWrap}>
              {CHANNELS.map((channel) => (
                <Pressable
                  key={channel.id}
                  onPress={() => router.push(channel.route)}
                  accessibilityRole="button"
                  accessibilityLabel={t(channel.a11yKey)}
                  style={({ pressed }) => [
                    styles.channelPill,
                    {
                      backgroundColor: colors.surfaceRaised,
                      borderColor: colors.borderSoft,
                    },
                    pressed && { opacity: opacity.pressed },
                  ]}
                >
                  <Icon name={channel.icon} size="xs" color={colors.text} />
                  <Text style={[styles.channelText, { color: colors.text }]}>
                    {t(channel.titleKey)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Stack>

          {/* Signature Mint Prevention Card */}
          <View style={[styles.mintCard, { backgroundColor: colors.mint }]}>
            <View style={styles.mintTop}>
              <Text style={[styles.mintTitle, { color: colors.onMint }]}>
                {t("home.tile.familySafety.title")}{" "}
                <Text style={[styles.mintItalic, { color: colors.onMint }]}>
                  &amp; quiz
                </Text>
              </Text>
              <Icon name="shield-checkmark-outline" size="lg" color={colors.onMint} />
            </View>
            <Text style={[styles.mintSub, { color: colors.mintSubtle }]}>
              {t("home.tile.familySafety.subtitle")}
            </Text>
            <View style={styles.mintActions}>
              <Pressable
                onPress={() => router.push("/quiz")}
                accessibilityRole="button"
                accessibilityLabel={t("home.tile.quiz.a11y")}
                style={({ pressed }) => [
                  styles.mintBtnDark,
                  { backgroundColor: colors.pineDark },
                  pressed && { opacity: opacity.pressed },
                ]}
              >
                <Text style={[styles.mintBtnDarkText, { color: colors.white }]}>
                  {t("home.tile.quiz.title")}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push("/family-safety")}
                accessibilityRole="button"
                accessibilityLabel={t("home.tile.familySafety.a11y")}
                style={({ pressed }) => [
                  styles.mintBtnOutline,
                  pressed && { opacity: opacity.pressed },
                ]}
              >
                <Text style={[styles.mintBtnOutlineText, { color: colors.onMint }]}>
                  {t("home.tile.familySafety.title")}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Warm Coral Emergency Strip */}
          <Pressable
            onPress={() => router.navigate("/nood")}
            accessibilityRole="button"
            accessibilityLabel={t("home.tile.emergency.a11y")}
            style={({ pressed }) => [
              styles.coralStrip,
              { backgroundColor: colors.coral },
              pressed && { opacity: opacity.pressed },
            ]}
          >
            <View style={styles.coralTextWrap}>
              <Text style={[styles.coralTitle, { color: colors.onCoral }]}>
                {t("home.tile.emergency.title")}
              </Text>
              <Text style={[styles.coralSub, { color: colors.coralSubtle }]} numberOfLines={1}>
                {t("home.tile.emergency.subtitle")}
              </Text>
            </View>
            <View style={[styles.coralArrow, { backgroundColor: colors.pineDark }]}>
              <Icon name="arrow-forward" size="xs" color={colors.white} />
            </View>
          </Pressable>

          {/* Recent Alerts Preview */}
          <Stack gap="xs">
            <Row justify="space-between" align="center">
              <Label color={colors.textSoft} accessibilityRole="header">{t("home.alerts.headline")}</Label>
              {hasAlerts ? (
                <Pressable
                  onPress={() => router.navigate("/alerts")}
                  accessibilityRole="button"
                  accessibilityLabel={t("alerts.viewAll", { count: alerts.length })}
                  hitSlop={spacing.xs}
                >
                  <Text style={[styles.seeAll, { color: colors.jade }]}>
                    {t("alerts.viewAll", { count: alerts.length })}
                  </Text>
                </Pressable>
              ) : null}
            </Row>
            {!alertsLoaded ? null : hasAlerts ? (
              <Stack gap="sm">
                {alerts.slice(0, 3).map((alert) => (
                  <AlertCard key={alert.id} alert={alert} variant="brief" />
                ))}
              </Stack>
            ) : (
              <EmptyState
                icon="shield-checkmark-outline"
                title={t("home.alerts.empty.title")}
                body={t("home.alerts.empty.body", { country: t(countryProfile.labelKey) })}
                tone="default"
              />
            )}
          </Stack>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  heroWash: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: 22,
    gap: 12,
  },
  heroHeadlineWrap: {
    paddingTop: 8,
    gap: 2,
  },
  heroSans: {
    fontFamily: "PublicSans_400Regular",
    fontSize: 33,
    lineHeight: 37,
    letterSpacing: -0.9,
  },
  heroItalic: {
    fontFamily: "Newsreader_400Regular_Italic",
    fontSize: 35,
    lineHeight: 38,
    letterSpacing: -0.6,
    marginLeft: 18,
  },
  heroSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  searchPill: {
    borderRadius: radii.pill,
    paddingLeft: 15,
    paddingRight: 5,
    paddingVertical: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    minHeight: 50,
  },
  searchInput: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 19,
    paddingVertical: 6,
    minWidth: 0,
  },
  searchBtn: {
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  pasteIconBtn: {
    padding: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  detectedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 6,
  },
  detectedText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  searchBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    lineHeight: 17,
  },
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: 10,
    gap: 16,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  channelPill: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 13,
    paddingVertical: 9,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  channelText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12.5,
    lineHeight: 17,
  },
  mintCard: {
    borderRadius: radii.xl,
    padding: 18,
    gap: 8,
  },
  mintTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  mintTitle: {
    fontFamily: "PublicSans_500Medium",
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.4,
    flex: 1,
  },
  mintItalic: {
    fontFamily: "Newsreader_400Regular_Italic",
    fontSize: 22,
  },
  mintSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
  },
  mintActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  mintBtnDark: {
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  mintBtnDarkText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
    lineHeight: 16,
  },
  mintBtnOutline: {
    borderWidth: 1,
    borderColor: "rgba(6,35,31,0.34)",
    borderRadius: radii.pill,
    paddingHorizontal: 15,
    paddingVertical: 10,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  mintBtnOutlineText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
    lineHeight: 16,
  },
  coralStrip: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  coralTextWrap: {
    flex: 1,
    gap: 1,
  },
  coralTitle: {
    fontFamily: "PublicSans_600SemiBold",
    fontSize: 15,
    lineHeight: 20,
  },
  coralSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  coralArrow: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  seeAll: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
});

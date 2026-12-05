import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/Button";
import { Icon, type IconName } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { SegmentedControl } from "../../src/components/SegmentedControl";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { iconContainers, layout, opacity, spacing } from "../../src/theme/tokens";
import type { ThemePreference } from "../../src/theme/tokens";
import { useConfig, useUpdateConfig } from "../../src/state/ConfigContext";
import { useLocale, detectLocale, useT } from "../../src/i18n/index";
import type { SupportedLocale, TranslationKey } from "../../src/i18n/types";
import { clearScanHistory } from "../../src/repositories/scan-history";
import {
  captureException,
  flushCrashReporting,
  getCrashReportingDiagnostics,
  initializeCrashReporting,
  setCrashReportingEnabled,
} from "../../src/services/crash-reporting";

type SettingsRowProps = {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
  chevron?: boolean;
};

function SettingsRow({ icon, title, subtitle, onPress, chevron = true }: SettingsRowProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}
    >
      <Surface tone="default" variant="panel" padding="md">
        <Row gap="sm" justify="space-between" align="center">
          <Row gap="sm" flex={1} align="center">
            <Box
              background={colors.primary}
              radius="xs"
              width={iconContainers.md}
              height={iconContainers.md}
              align="center"
              justify="center"
            >
              <Icon name={icon} size="md" color={colors.onPrimary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{title}</Title>
              <Body color={colors.textSoft}>{subtitle}</Body>
            </Stack>
          </Row>
          {chevron ? <Icon name="chevron-forward" size="md" color={colors.textSoft} /> : null}
        </Row>
      </Surface>
    </Pressable>
  );
}

const LANGUAGE_OPTIONS: { value: "auto" | SupportedLocale; labelKey: "settings.language.auto" | "settings.language.nl" | "settings.language.fr" | "settings.language.en" | "settings.language.de" }[] = [
  { value: "auto", labelKey: "settings.language.auto" },
  { value: "nl", labelKey: "settings.language.nl" },
  { value: "fr", labelKey: "settings.language.fr" },
  { value: "en", labelKey: "settings.language.en" },
  { value: "de", labelKey: "settings.language.de" },
];

const THEME_OPTIONS: { value: ThemePreference; key: string }[] = [
  { value: "system", key: "settings.theme.system" },
  { value: "light", key: "settings.theme.light" },
  { value: "dark", key: "settings.theme.dark" },
];

export default function SettingsScreen() {
  const colors = useThemeColors();
  const config = useConfig();
  const updateConfig = useUpdateConfig();
  const t = useT();
  useLocale();
  const detectedLocale = detectLocale();
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(false);
  const [diagnosticsBusy, setDiagnosticsBusy] = useState(true);
  const diagnosticsChanging = useRef(false);

  useEffect(() => {
    let mounted = true;
    void initializeCrashReporting().finally(() => {
      if (mounted) {
        setDiagnosticsEnabled(getCrashReportingDiagnostics().optedIn);
        setDiagnosticsBusy(false);
      }
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  async function handleDiagnosticsChange(value: string) {
    if (diagnosticsBusy || diagnosticsChanging.current) return;
    diagnosticsChanging.current = true;
    setDiagnosticsBusy(true);
    try {
      await setCrashReportingEnabled(value === "on");
    } catch {
      Alert.alert(t("settings.diagnostics.errorTitle"), t("settings.diagnostics.errorBody"));
    } finally {
      setDiagnosticsEnabled(getCrashReportingDiagnostics().optedIn);
      diagnosticsChanging.current = false;
      setDiagnosticsBusy(false);
    }
  }

  function handleClearHistory() {
    Alert.alert(
      t("settings.alert.clearHistory.title"),
      t("settings.alert.clearHistory.body"),
      [
        { text: t("settings.alert.clearHistory.cancel"), style: "cancel" },
        { text: t("settings.alert.clearHistory.confirm"), style: "destructive", onPress: () => { void clearScanHistory(); } },
      ]
    );
  }

  async function handleSentrySmokeTest() {
    const testId = new Date().toISOString();
    const diagnostics = getCrashReportingDiagnostics();
    const eventId = captureException(new Error(`KlikNiet in-app Sentry smoke test ${testId}`), {
      source: "settings-screen",
      testId,
      sentryProjectId: diagnostics.projectId,
    });
    if (!eventId) {
      Alert.alert(
        t("settings.alert.sentry.inactive"),
        t("settings.alert.sentry.inactiveBody", { projectId: diagnostics.projectId, environment: diagnostics.environment })
      );
      return;
    }
    const flushed = await flushCrashReporting();
    Alert.alert(
      t("settings.alert.sentry.sent"),
      t("settings.alert.sentry.sentBody", {
        eventId,
        testId,
        flushStatus: flushed ? t("settings.alert.sentry.flushOk") : t("settings.alert.sentry.flushNotConfirmed"),
      })
    );
  }

  const autoLabel = `${t("settings.language.auto")} (${t(`settings.language.${detectedLocale}` as Parameters<typeof t>[0])})`;
  const languageOptions = LANGUAGE_OPTIONS.map((opt) => ({
    value: opt.value,
    label: opt.value === "auto" ? autoLabel : t(opt.labelKey),
  }));
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar />

        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm" align="center">
            <Box background={colors.primary} radius="xs" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="language-outline" size="md" color={colors.onPrimary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{t("settings.language.label")}</Title>
              <Body color={colors.textSoft}>{t("settings.language.subtitle")}</Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={languageOptions}
            value={config.language}
            onChange={(v) => { void updateConfig({ language: v }); }}
            accessibilityLabel={t("settings.language.label")}
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm" align="center">
            <Box background={colors.primary} radius="xs" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="moon-outline" size="md" color={colors.onPrimary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{t("settings.theme.label")}</Title>
              <Body color={colors.textSoft}>
                {config.theme === "system" ? t("settings.theme.subtitleSystem") : t("settings.theme.subtitleFixed")}
              </Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={THEME_OPTIONS.map((opt) => ({ value: opt.value, label: t(opt.key as TranslationKey) }))}
            value={config.theme}
            onChange={(v) => { void updateConfig({ theme: v }); }}
            accessibilityLabel={t("settings.theme.label")}
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm" align="center">
            <Box background={colors.primary} radius="xs" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="phone-portrait-outline" size="md" color={colors.onPrimary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{t("settings.haptics.label")}</Title>
              <Body color={colors.textSoft}>
                {config.haptics ? t("settings.haptics.subtitleOn") : t("settings.haptics.subtitleOff")}
              </Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={[
              { value: "on", label: t("settings.haptics.on") },
              { value: "off", label: t("settings.haptics.off") }
            ]}
            value={config.haptics ? "on" : "off"}
            onChange={(value) => { void updateConfig({ haptics: value === "on" }); }}
            accessibilityLabel={t("settings.haptics.label")}
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="md">
          <Title>{t("settings.diagnostics.title")}</Title>
          <Body color={colors.textSoft}>{t("settings.diagnostics.description")}</Body>
          <SegmentedControl
            options={[
              { value: "off", label: t("settings.haptics.off") },
              { value: "on", label: t("settings.haptics.on") },
            ]}
            value={diagnosticsEnabled ? "on" : "off"}
            disabled={diagnosticsBusy}
            onChange={(value) => { void handleDiagnosticsChange(value); }}
            accessibilityLabel={t("settings.diagnostics.title")}
          />
        </Surface>

        <Stack gap="sm">
          <SettingsRow
            icon="time-outline"
            title={t("settings.row.history")}
            subtitle={t("settings.row.historySubtitle")}
            onPress={() => router.push("/history")}
          />
          <SettingsRow
            icon="help-circle-outline"
            title={t("settings.row.faq")}
            subtitle={t("settings.row.faqSubtitle")}
            onPress={() => router.push("/faq")}
          />
          <SettingsRow
            icon="shield-outline"
            title={t("profile.privacy")}
            subtitle={t("profile.privacySubtitle")}
            onPress={() => router.push("/privacy")}
          />
          <SettingsRow
            icon="trash-outline"
            title={t("settings.row.clearHistory")}
            subtitle={t("settings.row.clearHistorySubtitle")}
            onPress={handleClearHistory}
            chevron={false}
          />
          {process.env.EXPO_PUBLIC_APP_ENV !== "production" ? (
            <SettingsRow
              icon="bug-outline"
              title={t("settings.row.sentryTest")}
              subtitle={t("settings.row.sentryTestSubtitle")}
              onPress={() => { void handleSentrySmokeTest(); }}
              chevron={false}
            />
          ) : null}
        </Stack>

        <View style={styles.logout}>
          <Button variant="ghost" icon="log-out-outline" onPress={() => {}}>
            {t("settings.row.logout")}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  logout: {
    alignItems: "center",
    paddingTop: spacing.lg,
  },
});

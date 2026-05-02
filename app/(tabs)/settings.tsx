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
import { useLocale, detectLocale, t } from "../../src/i18n/index";
import type { SupportedLocale } from "../../src/i18n/types";
import { clearScanHistory } from "../../src/repositories/scan-history";
import {
  captureException,
  flushCrashReporting,
  getCrashReportingDiagnostics,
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
              <Icon name={icon} size="md" color={colors.textInverse} />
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

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Systeem" },
  { value: "light", label: "Licht" },
  { value: "dark", label: "Donker" },
];

function handleClearHistory() {
  Alert.alert(
    "Geschiedenis wissen",
    "Alle opgeslagen scanresultaten worden permanent verwijderd. Dit kan niet ongedaan worden gemaakt.",
    [
      { text: "Annuleren", style: "cancel" },
      { text: "Wissen", style: "destructive", onPress: () => { void clearScanHistory(); } },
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
    Alert.alert("Sentry niet actief", `Geen ID.\n\nProject: ${diagnostics.projectId}\nOmgeving: ${diagnostics.environment}`);
    return;
  }
  const flushed = await flushCrashReporting();
  Alert.alert("Sentry test verzonden", `Event ID: ${eventId}\nTest ID: ${testId}\nFlush: ${flushed ? "ok" : "niet bevestigd"}`);
}

export default function SettingsScreen() {
  const colors = useThemeColors();
  const config = useConfig();
  const updateConfig = useUpdateConfig();
  useLocale();
  const detectedLocale = detectLocale();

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
              <Icon name="language-outline" size="md" color={colors.textInverse} />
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
              <Icon name="moon-outline" size="md" color={colors.textInverse} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>Weergave</Title>
              <Body color={colors.textSoft}>
                {config.theme === "system" ? "Volgt systeem" : "Kies een vaste appweergave"}
              </Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={THEME_OPTIONS}
            value={config.theme}
            onChange={(v) => { void updateConfig({ theme: v }); }}
            accessibilityLabel="Weergave"
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm" align="center">
            <Box background={colors.primary} radius="xs" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="phone-portrait-outline" size="md" color={colors.textInverse} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>Haptische feedback</Title>
              <Body color={colors.textSoft}>
                {config.haptics ? "Trillingen bij risicowaarschuwingen" : "Geen trillingen"}
              </Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={[{ value: "on", label: "Aan" }, { value: "off", label: "Uit" }]}
            value={config.haptics ? "on" : "off"}
            onChange={() => { void updateConfig({ haptics: !config.haptics }); }}
            accessibilityLabel="Haptische feedback"
          />
        </Surface>

        <Stack gap="sm">
          <SettingsRow
            icon="time-outline"
            title="Mijn controles"
            subtitle="Bekijk je scangeschiedenis"
            onPress={() => router.push("/history")}
          />
          <SettingsRow
            icon="help-circle-outline"
            title="Veelgestelde vragen"
            subtitle="Antwoorden op veelgestelde vragen"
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
            title="Wis geschiedenis"
            subtitle="Verwijder alle opgeslagen scanresultaten"
            onPress={handleClearHistory}
            chevron={false}
          />
          {process.env.EXPO_PUBLIC_APP_ENV !== "production" ? (
            <SettingsRow
              icon="bug-outline"
              title="Sentry test"
              subtitle="Verzend een testfout naar Sentry"
              onPress={() => { void handleSentrySmokeTest(); }}
              chevron={false}
            />
          ) : null}
        </Stack>

        <View style={styles.logout}>
          <Button variant="ghost" icon="log-out-outline" onPress={() => {}}>
            Uitloggen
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
    paddingBottom: layout.tabBarHeight + spacing.xxxl,
    gap: spacing.md,
  },
  logout: {
    alignItems: "center",
    paddingTop: spacing.lg,
  },
});

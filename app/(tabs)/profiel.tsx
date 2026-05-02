import { Alert, StyleSheet, Pressable, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Title, Body, Meta } from "../../src/components/ui/Typography";
import { colors, radii, spacing } from "../../src/theme/tokens";
import { useThemeColors, useTheme } from "../../src/theme/ThemeContext";
import type { ThemePreference } from "../../src/theme/tokens";
import { clearScanHistory } from "../../src/repositories/scan-history";
import { useConfig, useUpdateConfig } from "../../src/state/ConfigContext";
import { useLocale, detectLocale, t } from "../../src/i18n/index";
import type { SupportedLocale } from "../../src/i18n/types";
import {
  captureException,
  flushCrashReporting,
  getCrashReportingDiagnostics,
} from "../../src/services/crash-reporting";

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  chevron?: boolean;
};

function SettingsRow({ icon, title, subtitle, onPress, chevron = true }: SettingsRowProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Surface tone="default" variant="panel" padding="md">
        <Row gap="sm" justify="space-between" align="center">
          <Row gap="sm" flex={1} align="center">
            <Box background={themeColors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
              <Ionicons name={icon} size={18} color={themeColors.primary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{title}</Title>
              <Body color={themeColors.textSoft}>{subtitle}</Body>
            </Stack>
          </Row>
          {chevron ? <Ionicons name="chevron-forward" size={18} color={themeColors.textSoft} /> : null}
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
      {
        text: "Wissen",
        style: "destructive",
        onPress: () => { void clearScanHistory(); },
      },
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
      "Sentry niet actief",
      `De app heeft geen Sentry event ID gekregen.\n\nProject: ${diagnostics.projectId}\nOmgeving: ${diagnostics.environment}`
    );
    return;
  }

  const flushed = await flushCrashReporting();

  Alert.alert(
    "Sentry test verzonden",
    `Event ID: ${eventId}\nTest ID: ${testId}\nProject: ${diagnostics.projectId}\nOmgeving: ${diagnostics.environment}\nFlush: ${flushed ? "ok" : "niet bevestigd"}`
  );
}

export default function SettingsScreen() {
  const config = useConfig();
  const updateConfig = useUpdateConfig();
  const locale = useLocale();
  const detectedLocale = detectLocale();
  const themeColors = useThemeColors();
  const { name: resolvedTheme } = useTheme();

  const autoLabel = `${t("settings.language.auto")} (${t(`settings.language.${detectedLocale}` as Parameters<typeof t>[0])})`;

  async function handleLanguageChange(value: "auto" | SupportedLocale) {
    await updateConfig({ language: value });
  }

  async function handleThemeChange(value: ThemePreference) {
    await updateConfig({ theme: value });
  }

  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Instellingen"
      title="Instellingen"
      description="Beheer je gegevens en leer meer over KlikNiet."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
            <Ionicons name="language-outline" size={18} color={themeColors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("settings.language.label")}</Title>
            <Body color={colors.textSoft}>{t("settings.language.subtitle")}</Body>
          </Stack>
        </Row>
        <Row gap="xs" style={styles.chipRow}>
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = config.language === opt.value;
            const label = opt.value === "auto" ? autoLabel : t(opt.labelKey);
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => void handleLanguageChange(opt.value)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={[
                  styles.chip,
                  { backgroundColor: themeColors.surfaceContainerHigh },
                  active && { backgroundColor: themeColors.secondaryContainer },
                ]}
              >
                <Meta color={active ? themeColors.primary : themeColors.textSoft}>{label}</Meta>
              </TouchableOpacity>
            );
          })}
        </Row>
      </Surface>

      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
            <Ionicons name="moon-outline" size={18} color={themeColors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Weergave</Title>
            <Body color={themeColors.textSoft}>
              {config.theme === "system" ? `Volgt systeem (${resolvedTheme === "dark" ? "donker" : "licht"})` : "Kies een vaste appweergave"}
            </Body>
          </Stack>
        </Row>
        <Row gap="xs" style={styles.chipRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = config.theme === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => void handleThemeChange(opt.value)}
                accessibilityRole="button"
                accessibilityLabel={opt.label}
                style={[
                  styles.chip,
                  { backgroundColor: themeColors.surfaceContainerHigh },
                  active && { backgroundColor: themeColors.secondaryContainer },
                ]}
              >
                <Meta color={active ? themeColors.primary : themeColors.textSoft}>{opt.label}</Meta>
              </TouchableOpacity>
            );
          })}
        </Row>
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
          title="Privacy"
          subtitle="Geen data, geen accounts, alles blijft lokaal"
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

      <Surface tone="muted" variant="panel" padding="md">
        <Stack gap={2} align="center">
          <Meta color={themeColors.textMuted}>KlikNiet versie 1.0.0</Meta>
          <Meta color={themeColors.textMuted}>Bescherm jezelf. Bescherm anderen.</Meta>
        </Stack>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
  chipRow: {
    flexWrap: "wrap",
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
  },
  chipActive: {
    backgroundColor: colors.secondaryContainer,
  },
});

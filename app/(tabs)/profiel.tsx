import { Alert, StyleSheet, Pressable, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Title, Body, Meta } from "../../src/components/ui/Typography";
import { colors, radii, spacing } from "../../src/theme/tokens";
import { clearScanHistory } from "../../src/repositories/scan-history";
import { configRepo } from "../../src/repositories/config";
import { useConfig } from "../../src/state/ConfigContext";
import { useLocale, detectLocale, t } from "../../src/i18n/index";
import type { SupportedLocale } from "../../src/i18n/types";

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  chevron?: boolean;
};

function SettingsRow({ icon, title, subtitle, onPress, chevron = true }: SettingsRowProps) {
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
            <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
              <Ionicons name={icon} size={18} color={colors.primary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{title}</Title>
              <Body color={colors.textSoft}>{subtitle}</Body>
            </Stack>
          </Row>
          {chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textSoft} /> : null}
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

export default function SettingsScreen() {
  const config = useConfig();
  const locale = useLocale();
  const detectedLocale = detectLocale();

  const autoLabel = `${t("settings.language.auto")} (${t(`settings.language.${detectedLocale}` as Parameters<typeof t>[0])})`;

  async function handleLanguageChange(value: "auto" | SupportedLocale) {
    await configRepo.saveConfig({ ...config, language: value });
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
          <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
            <Ionicons name="language-outline" size={18} color={colors.primary} />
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
                style={[styles.chip, active && styles.chipActive]}
              >
                <Meta color={active ? colors.primary : colors.textSoft}>{label}</Meta>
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
      </Stack>

      <Surface tone="muted" variant="panel" padding="md">
        <Stack gap={2} align="center">
          <Meta color={colors.textMuted}>KlikNiet versie 1.0.0</Meta>
          <Meta color={colors.textMuted}>Bescherm jezelf. Bescherm anderen.</Meta>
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

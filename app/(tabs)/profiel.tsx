import { Alert, StyleSheet, Pressable } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Title, Body, Meta } from "../../src/components/ui/Typography";
import { colors } from "../../src/theme/tokens";
import { clearScanHistory } from "../../src/repositories/scan-history";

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
            <Box
              background={colors.secondaryContainer}
              radius={18}
              width={36}
              height={36}
              align="center"
              justify="center"
            >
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

function handleClearHistory() {
  Alert.alert(
    "Geschiedenis wissen",
    "Alle opgeslagen scanresultaten worden permanent verwijderd. Dit kan niet ongedaan worden gemaakt.",
    [
      { text: "Annuleren", style: "cancel" },
      {
        text: "Wissen",
        style: "destructive",
        onPress: () => {
          void clearScanHistory();
        },
      },
    ]
  );
}

export default function SettingsScreen() {
  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Instellingen"
      title="Instellingen"
      description="Beheer je gegevens en leer meer over KlikNiet."
    >
      <Stack gap="sm">
        <SettingsRow
          icon="time-outline"
          title="Mijn controles"
          subtitle="Bekijk je scan-geschiedenis"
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
});

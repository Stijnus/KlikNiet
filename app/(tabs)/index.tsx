import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionTile } from "../../src/components/ActionTile";
import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { useConfig } from "../../src/state/ConfigContext";
import { colors, layout, radii, spacing } from "../../src/theme/tokens";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Display, Headline, Label, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { t } from "../../src/i18n/index";
import type { AlertItem } from "../../src/domain/scan";

export default function HomeScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const themeColors = useThemeColors();
  const config = useConfig();

  useEffect(() => {
    alertRepo.getAlerts().then(setAlerts).catch(() => {});
  }, []);

  const unreadCount = alerts.length;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeColors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar
          onProfile={() => router.push("/(tabs)/profiel")}
          onNotifications={() => router.push("/(tabs)/alerts")}
          unreadCount={unreadCount}
        />

        {config.maintenanceMessage ? (
          <Surface tone="accent" variant="panel" padding={16} gap="xs" style={{ marginBottom: spacing.sm }}>
            <Row gap="xs">
              <Ionicons name="warning-outline" size={18} color={colors.caution} />
              <Body color={colors.caution}>{config.maintenanceMessage}</Body>
            </Row>
          </Surface>
        ) : null}

        <Stack gap="xs">
          <Label color={colors.textSoft}>{t("home.label.staySafe")}</Label>
          <Display>
            {t("home.display.line1")}{"\n"}
            <Display color={colors.brandMuted}>{t("home.display.line2")}</Display>
          </Display>
        </Stack>

        <View style={styles.helpWrap}>
          <Box style={[styles.helpBackdrop, { backgroundColor: themeColors.brandSoftMuted }]} />
          <Surface variant="inset" style={styles.helpVisual} tone="muted" padding={0}>
            <Ionicons name="shield-checkmark" size={52} color={colors.brandTint} />
          </Surface>
          <Surface tone="glass" variant="panel" style={styles.helpCard} padding={20} gap="md">
            <Row gap="sm">
              <Box background={colors.primaryContainer} radius={12} width={34} height={34} align="center" justify="center">
                <Ionicons name="bulb" size={18} color={colors.white} />
              </Box>
              <Title>{t("home.card.title")}</Title>
            </Row>
            <Body color={colors.textSecondary} style={{ maxWidth: 210 }}>
              {t("home.card.description")}
            </Body>
            <Button variant="primary" onPress={() => router.push("/link-check")}>
              Start een controle
            </Button>
          </Surface>
        </View>

        <Stack gap="md">
          <Headline>Essentiële tools</Headline>
          <Stack gap="md">
            <Row gap="md">
              <ActionTile
                icon="link-outline"
                title="Link checken"
                description="Plak een URL en controleer de structuur"
                onPress={() => router.push("/link-check")}
                accessibilityLabel="Link checken: controleer een verdachte URL"
                style={styles.toolWide}
              />
              <ActionTile
                icon="keypad-outline"
                title="Nummer"
                onPress={() => router.push("/number-check")}
                accessibilityLabel="Nummer checken: controleer een verdacht telefoonnummer"
                compact
                muted
                style={styles.toolSlim}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="chatbubble-outline"
                title="Bericht"
                description="Analyseer een SMS of chat"
                onPress={() => router.push("/message-check")}
                accessibilityLabel="Bericht checken: analyseer een verdacht SMS of chatbericht"
                muted
                style={styles.toolHalf}
              />
              <ActionTile
                icon="qr-code-outline"
                title="QR-code"
                description="Scan of plak QR-inhoud"
                onPress={() => router.push("/qr-check")}
                accessibilityLabel="QR-code checken: scan of analyseer een verdachte QR-code"
                muted
                style={styles.toolHalf}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="camera-outline"
                title="Screenshot"
                description="Loop door een begeleide checklist"
                onPress={() => router.push("/screenshot-check")}
                accessibilityLabel="Screenshot checken: loop door een begeleide checklist"
                muted
                style={styles.toolHalf}
              />
              <ActionTile
                icon="mail-outline"
                title="E-mailheaders"
                description="Analyseer authenticatie en afzender"
                onPress={() => router.push("/email-header-check")}
                accessibilityLabel="E-mailheaders checken: analyseer SPF, DKIM, DMARC en afzenderinfo"
                muted
                style={styles.toolHalf}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="sparkles-outline"
                title="Geklikt?"
                description="Open noodstappen en officiële hulp"
                onPress={() => router.push("/nood")}
                accessibilityLabel="Al geklikt? Open noodstappen en officiële hulpbronnen"
                warning
                style={styles.toolHalf}
              />
            </Row>
          </Stack>
        </Stack>

        <Stack gap="md">
          <Row justify="space-between" align="flex-end">
            <Headline>Recente meldingen</Headline>
            <Label color={colors.primary}>België • Vandaag</Label>
          </Row>
          <Stack gap="md">
            {alerts.slice(0, 2).map((alert) => (
              <AlertCard key={alert.id} alert={alert} variant="brief" />
            ))}
          </Stack>
        </Stack>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: layout.tabBarHeight + spacing.xxxl,
    gap: spacing.xl,
  },
  helpWrap: {
    minHeight: 172,
    justifyContent: "center",
    position: "relative",
  },
  helpBackdrop: {
    position: "absolute",
    right: 6,
    top: 26,
    width: 124,
    height: 124,
    borderRadius: radii.xl,
    backgroundColor: colors.brandSoftMuted,
    transform: [{ rotate: "-12deg" }],
  },
  helpVisual: {
    position: "absolute",
    right: 0,
    top: 38,
    width: 116,
    height: 104,
    alignItems: "center",
    justifyContent: "center",
  },
  helpCard: {
    width: "84%",
  },
  toolWide: {
    flex: 1.8,
  },
  toolSlim: {
    flex: 1,
  },
  toolHalf: {
    flex: 1,
  },
});

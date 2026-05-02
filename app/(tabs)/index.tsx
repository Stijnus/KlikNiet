import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionTile } from "../../src/components/ActionTile";
import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { EmptyState } from "../../src/components/EmptyState";
import { Icon } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { useConfig } from "../../src/state/ConfigContext";
import { iconContainers, layout, radii, spacing } from "../../src/theme/tokens";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Display, Headline, Label, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { t } from "../../src/i18n/index";
import type { AlertItem } from "../../src/domain/scan";

function getGreeting(): "morning" | "afternoon" | "evening" {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

export default function HomeScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [alertsLoaded, setAlertsLoaded] = useState(false);
  const colors = useThemeColors();
  const config = useConfig();

  useEffect(() => {
    alertRepo
      .getAlerts()
      .then(setAlerts)
      .catch(() => {})
      .finally(() => setAlertsLoaded(true));
  }, []);

  const unreadCount = alerts.length;
  const hasAlerts = alerts.length > 0;
  const greetingTime = useMemo(() => getGreeting(), []);
  const greetingText = t(`home.greeting.${greetingTime}` as Parameters<typeof t>[0]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar
          onProfile={() => router.navigate("/profiel")}
          onNotifications={() => router.navigate("/alerts")}
          unreadCount={unreadCount}
        />

        {config.maintenanceMessage ? (
          <Surface tone="caution" variant="panel" gap="xs">
            <Row gap="xs">
              <Icon name="warning-outline" size="md" color={colors.caution} />
              <Body color={colors.caution}>{config.maintenanceMessage}</Body>
            </Row>
          </Surface>
        ) : null}

        <View style={styles.hero}>
          <Text
            style={[styles.heroWatermark, { color: colors.primary }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            KlikNiet
          </Text>
          <Stack gap="xs">
            <Label color={colors.textSoft}>{t("home.label.staySafe")}</Label>
            <Display>
              {greetingText}, Alex
            </Display>
            <Row gap="xs" align="center">
              <Icon name="checkmark-circle" size="md" color={colors.success} />
              <Body color={colors.textSoft}>{t("home.status.safe")}</Body>
            </Row>
          </Stack>
        </View>

        <Surface tone="default" variant="hero" gap="md">
          <Row gap="sm">
            <Box
              background={colors.primary}
              radius="xs"
              width={iconContainers.md}
              height={iconContainers.md}
              align="center"
              justify="center"
            >
              <Icon name="bulb" size="md" color={colors.textInverse} />
            </Box>
            <Title>{t("home.card.title")}</Title>
          </Row>
          <Body color={colors.textSoft}>{t("home.card.description")}</Body>
          <Button variant="primary" onPress={() => router.push("/link-check")}>
            Start een controle
          </Button>
        </Surface>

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
                style={styles.toolHalf}
              />
              <ActionTile
                icon="qr-code-outline"
                title="QR-code"
                description="Scan of plak QR-inhoud"
                onPress={() => router.push("/qr-check")}
                accessibilityLabel="QR-code checken: scan of analyseer een verdachte QR-code"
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
                style={styles.toolHalf}
              />
              <ActionTile
                icon="mail-outline"
                title="E-mailheaders"
                description="Analyseer authenticatie en afzender"
                onPress={() => router.push("/email-header-check")}
                accessibilityLabel="E-mailheaders checken: analyseer SPF, DKIM, DMARC en afzenderinfo"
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
                style={styles.toolHalf}
              />
            </Row>
          </Stack>
        </Stack>

        <Stack gap="md">
          <Row justify="space-between" align="flex-end">
            <Headline>Recente meldingen</Headline>
            {hasAlerts ? <Label color={colors.primary}>België • Vandaag</Label> : null}
          </Row>
          {!alertsLoaded ? null : hasAlerts ? (
            <Stack gap="md">
              {alerts.slice(0, 2).map((alert) => (
                <AlertCard key={alert.id} alert={alert} variant="brief" />
              ))}
            </Stack>
          ) : (
            <EmptyState
              icon="shield-checkmark-outline"
              title="Geen meldingen"
              body="Er zijn op dit moment geen actieve waarschuwingen in België."
              tone="quiet"
            />
          )}
        </Stack>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: layout.tabBarHeight + spacing.xxxl,
    gap: spacing.xl,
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
  hero: {
    position: "relative",
    overflow: "hidden",
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  heroWatermark: {
    position: "absolute",
    right: -16,
    top: -32,
    fontSize: 72,
    fontWeight: "700",
    fontFamily: "PublicSans_700Bold",
    opacity: 0.06,
    letterSpacing: -1,
  },
});

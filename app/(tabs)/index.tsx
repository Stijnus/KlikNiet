import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionTile } from "../../src/components/ActionTile";
import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { EmptyState } from "../../src/components/EmptyState";
import { Icon } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { useConfig } from "../../src/state/ConfigContext";
import { iconContainers, layout, spacing } from "../../src/theme/tokens";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Display, Headline, Label, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useT } from "../../src/i18n/index";
import { getCountryProfile } from "../../src/domain/country";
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
  const t = useT();
  const countryProfile = getCountryProfile(config.country);

  useEffect(() => {
    alertRepo
      .getAlerts(config.country)
      .then(setAlerts)
      .catch(() => {})
      .finally(() => setAlertsLoaded(true));
  }, [config.country]);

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
          <Ionicons
            name="shield-checkmark"
            size={140}
            color={colors.primary}
            style={styles.heroWatermark}
            accessible={false}
          />
          <Stack gap="md">
            <Image
              source={require("../../assets/icon.png")}
              style={styles.heroLogoMark}
              resizeMode="contain"
              accessible={false}
            />
            <Stack gap="xs">
              <Label color={colors.textSoft}>{t("home.label.staySafe")}</Label>
              <Display>
                {greetingText}, {t("home.eyebrow")}
              </Display>
              <Row gap="xs" align="center">
                <Icon name="checkmark-circle" size="md" color={colors.success} />
                <Body color={colors.textSoft}>{t("home.status.safe")}</Body>
              </Row>
            </Stack>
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
              <Icon name="bulb-outline" size="md" color={colors.textInverse} />
            </Box>
            <Title>{t("home.card.title")}</Title>
          </Row>
          <Body color={colors.textSoft}>{t("home.card.description")}</Body>
          <Button variant="primary" onPress={() => router.push("/link-check")}>
            {t("home.title")}
          </Button>
        </Surface>

        <Stack gap="md">
          <Headline>{t("home.essentialTools")}</Headline>
          <Stack gap="md">
            <Row gap="md">
              <ActionTile
                icon="link-outline"
                title={t("home.tile.link.title")}
                description={t("home.tile.link.subtitle")}
                onPress={() => router.push("/link-check")}
                accessibilityLabel={t("home.tile.link.a11y")}
                style={styles.toolWide}
              />
              <ActionTile
                icon="keypad-outline"
                title={t("home.tile.phone.title")}
                onPress={() => router.push("/number-check")}
                accessibilityLabel={t("home.tile.phone.a11y")}
                compact
                style={styles.toolSlim}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="chatbubble-outline"
                title={t("home.tile.message.title")}
                description={t("home.tile.message.subtitle")}
                onPress={() => router.push("/message-check")}
                accessibilityLabel={t("home.tile.message.a11y")}
                style={styles.toolHalf}
              />
              <ActionTile
                icon="qr-code-outline"
                title={t("home.tile.qr.title")}
                description={t("home.tile.qr.subtitle")}
                onPress={() => router.push("/qr-check")}
                accessibilityLabel={t("home.tile.qr.a11y")}
                style={styles.toolHalf}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="camera-outline"
                title={t("home.tile.screenshot.title")}
                description={t("home.tile.screenshot.subtitle")}
                onPress={() => router.push("/screenshot-check")}
                accessibilityLabel={t("home.tile.screenshot.a11y")}
                style={styles.toolHalf}
              />
              <ActionTile
                icon="mail-outline"
                title={t("home.tile.emailHeader.title")}
                description={t("home.tile.emailHeader.subtitle")}
                onPress={() => router.push("/email-header-check")}
                accessibilityLabel={t("home.tile.emailHeader.a11y")}
                style={styles.toolHalf}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="alert-circle-outline"
                title={t("home.tile.emergency.title")}
                description={t("home.tile.emergency.subtitle")}
                onPress={() => router.push("/nood")}
                accessibilityLabel={t("home.tile.emergency.a11y")}
                style={styles.toolWide}
              />
            </Row>
          </Stack>
        </Stack>

        <Stack gap="md">
          <Row justify="space-between" align="flex-end">
            <Headline>{t("home.alerts.headline")}</Headline>
            {hasAlerts ? <Label color={colors.primary}>{t("home.alerts.location", { country: t(countryProfile.labelKey) })}</Label> : null}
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
              title={t("home.alerts.empty.title")}
              body={t("home.alerts.empty.body", { country: t(countryProfile.labelKey) })}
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
    right: -28,
    top: -20,
    opacity: 0.07,
  },
  heroLogoMark: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
});

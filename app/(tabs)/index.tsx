import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { AppState, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionTile } from "../../src/components/ActionTile";
import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { EmptyState } from "../../src/components/EmptyState";
import { Icon } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { useConfig } from "../../src/state/ConfigContext";
import { layout, spacing } from "../../src/theme/tokens";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { Row, Stack } from "../../src/components/ui/Layout";
import { Body, Headline, Label } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useT } from "../../src/i18n/index";
import { getCountryProfile } from "../../src/domain/country";
import type { AlertItem } from "../../src/domain/scan";

export default function HomeScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [alertsLoaded, setAlertsLoaded] = useState(false);
  const colors = useThemeColors();
  const config = useConfig();
  const t = useT();
  const countryProfile = getCountryProfile(config.country);

  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = () => {
      void alertRepo.getAlerts(config.country)
        .then((items) => { if (active) setAlerts(items); })
        .catch(() => {})
        .finally(() => { if (active) setAlertsLoaded(true); });
    };
    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => { active = false; subscription.remove(); };
  }, [config.country]));

  const unreadCount = alerts.length;
  const hasAlerts = alerts.length > 0;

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

        <Stack gap="xs">
          <Headline>{t("home.card.title")}</Headline>
          <Body color={colors.textSoft}>{t("home.card.description")}</Body>
        </Stack>

        <Button variant="primary" size="lg" icon="link-outline" onPress={() => router.push("/link-check")}>
          {t("home.title")}
        </Button>
        <Button variant="secondary" icon="alert-circle-outline" onPress={() => router.push("/nood")}>
          {t("home.tile.emergency.title")}
        </Button>

        <Stack gap="md">
          <Headline>{t("home.essentialTools")}</Headline>
          <Stack gap="md">
            <Row gap="md" align="stretch">
              <ActionTile
                icon="chatbubble-outline"
                title={t("home.tile.message.title")}
                description={t("home.tile.message.subtitle")}
                onPress={() => router.push("/message-check")}
                accessibilityLabel={t("home.tile.message.a11y")}
                style={styles.toolHalf}
              />
              <ActionTile
                icon="call-outline"
                title={t("home.tile.phone.title")}
                description={t("home.tile.phone.subtitle")}
                onPress={() => router.push("/number-check")}
                accessibilityLabel={t("home.tile.phone.a11y")}
                style={styles.toolHalf}
              />
            </Row>
            <Row gap="md" align="stretch">
              <ActionTile
                icon="qr-code-outline"
                title={t("home.tile.qr.title")}
                description={t("home.tile.qr.subtitle")}
                onPress={() => router.push("/qr-check")}
                accessibilityLabel={t("home.tile.qr.a11y")}
                style={styles.toolHalf}
              />
              <ActionTile
                icon="image-outline"
                title={t("home.tile.screenshot.title")}
                description={t("home.tile.screenshot.subtitle")}
                onPress={() => router.push("/screenshot-check")}
                accessibilityLabel={t("home.tile.screenshot.a11y")}
                style={styles.toolHalf}
              />
            </Row>
            <ActionTile
              icon="mail-outline"
              title={t("home.tile.emailHeader.title")}
              description={t("home.tile.emailHeader.subtitle")}
              onPress={() => router.push("/email-header-check")}
              accessibilityLabel={t("home.tile.emailHeader.a11y")}
            />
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
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  toolHalf: {
    flex: 1,
  },
});

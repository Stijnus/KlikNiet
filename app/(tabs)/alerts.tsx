import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, RefreshControl, ScrollView } from "react-native";

import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { EmptyState } from "../../src/components/EmptyState";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { useConfig } from "../../src/state/ConfigContext";
import { Stack } from "../../src/components/ui/Layout";
import { Body } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { useT } from "../../src/i18n/index";
import { getCountryProfile } from "../../src/domain/country";
import type { AlertItem } from "../../src/domain/scan";

type FeedStatus = "loading" | "ready" | "error";

export default function AlertsScreen() {
  const config = useConfig();
  const selectedCountry = useRef(config.country);
  selectedCountry.current = config.country;
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [status, setStatus] = useState<FeedStatus>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [feedCountry, setFeedCountry] = useState(config.country);
  const colors = useThemeColors();
  const t = useT();
  const countryProfile = getCountryProfile(config.country);

  const loadAlerts = useCallback(async () => {
    try {
      const items = await alertRepo.getAlerts(config.country);
      if (selectedCountry.current !== config.country) return;
      setAlerts(items);
      setFeedCountry(config.country);
      setStatus("ready");
    } catch {
      if (selectedCountry.current !== config.country) return;
      setAlerts([]);
      setFeedCountry(config.country);
      setStatus("error");
    }
  }, [config.country]);

  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = async () => {
      try {
        const items = await alertRepo.getAlerts(config.country);
        if (active) { setAlerts(items); setFeedCountry(config.country); setStatus("ready"); }
      } catch {
        if (active) { setFeedCountry(config.country); setStatus("error"); }
      }
    };
    void refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => { active = false; subscription.remove(); };
  }, [config.country]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAlerts();
    setRefreshing(false);
  }, [loadAlerts]);

  const isEmpty = alerts.length === 0;
  const isFallback = status === "ready" && alerts.length > 0 && alerts.every((alert) => alert.source === "KlikNiet redactie");

  let body: React.ReactNode;
  if (status === "loading" || feedCountry !== config.country) {
    body = (
      <EmptyState
        icon="sync-outline"
        title={t("alerts.loading.title")}
        body={t("alerts.loading.body")}
        tone="quiet"
      />
    );
  } else if (status === "error") {
    body = (
      <EmptyState
        icon="cloud-offline-outline"
        title={t("alerts.error.title")}
        body={t("alerts.error.body")}
        tone="critical"
        iconColor={colors.error}
        action={
          <Button variant="secondary" size="sm" icon="refresh-outline" onPress={loadAlerts}>
            {t("alerts.error.retry")}
          </Button>
        }
      />
    );
  } else if (isEmpty) {
    body = (
      <EmptyState
        icon="shield-checkmark-outline"
        title={t("alerts.empty.title")}
        body={t("alerts.empty.body", { country: t(countryProfile.labelKey) })}
        tone="quiet"
      />
    );
  } else {
    body = (
      <Stack gap="md">
        {isFallback ? (
          <Surface tone="muted" variant="inset" gap="xs">
            <Body color={colors.textSoft}>{t("alerts.fallback.body")}</Body>
          </Surface>
        ) : null}
        {alerts.map((alert, index) => (
          <AlertCard key={alert.id} alert={alert} variant={index === 0 ? "lead" : "brief"} />
        ))}
      </Stack>
    );
  }

  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow={t("alerts.eyebrow")}
      title={t("alerts.title")}
      description={t("alerts.description", { country: t(countryProfile.labelKey) })}
      scrollable={false}
    >
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>
    </Screen>
  );
}

import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, RefreshControl, ScrollView } from "react-native";

import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { Chip } from "../../src/components/Chip";
import { EmergencyUtilityBar } from "../../src/components/EmergencyUtilityBar";
import { EmptyState } from "../../src/components/EmptyState";
import { FilterStrip } from "../../src/components/FilterStrip";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo, subscribeToAlerts } from "../../src/repositories/alerts";
import { markAlertsSeen } from "../../src/repositories/alert-read-state";
import { useConfig } from "../../src/state/ConfigContext";
import { Row, Stack } from "../../src/components/ui/Layout";
import { Body, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { useLocale, useT } from "../../src/i18n/index";
import { getCountryProfile } from "../../src/domain/country";
import type { AlertItem } from "../../src/domain/scan";

type FeedStatus = "loading" | "ready" | "error";
type AlertFilter = "all" | "high_risk" | "phishing" | "data_breach" | "banking" | "delivery";

const FILTER_OPTIONS: { value: AlertFilter; labelKey: string }[] = [
  { value: "all", labelKey: "alerts.filter.all" },
  { value: "high_risk", labelKey: "alerts.filter.highRisk" },
  { value: "phishing", labelKey: "alerts.filter.phishing" },
  { value: "data_breach", labelKey: "alerts.filter.dataBreach" },
  { value: "banking", labelKey: "alerts.filter.banking" },
  { value: "delivery", labelKey: "alerts.filter.delivery" },
];

function latestTimestamp(items: AlertItem[]): string | undefined {
  let latest: number | null = null;
  for (const item of items) {
    if (item.evergreen || !item.createdAt) continue;
    const ms = Date.parse(item.createdAt);
    if (!Number.isNaN(ms) && (latest === null || ms > latest)) {
      latest = ms;
    }
  }
  return latest !== null ? new Date(latest).toISOString() : undefined;
}

export default function AlertsScreen() {
  const config = useConfig();
  const locale = useLocale();
  const currentFeedKey = `${config.country}:${locale}`;
  const selectedFeedKey = useRef(currentFeedKey);
  selectedFeedKey.current = currentFeedKey;
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [status, setStatus] = useState<FeedStatus>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [feedKey, setFeedKey] = useState(currentFeedKey);
  const [filter, setFilter] = useState<AlertFilter>("all");
  const colors = useThemeColors();
  const t = useT();
  const countryProfile = getCountryProfile(config.country);

  const loadAlerts = useCallback(async () => {
    try {
      const items = await alertRepo.getAlerts(config.country, locale);
      if (selectedFeedKey.current !== currentFeedKey) return;
      setAlerts(items);
      setFeedKey(currentFeedKey);
      setStatus("ready");
      if (items.some((item) => !item.evergreen)) {
        void markAlertsSeen(config.country, latestTimestamp(items));
      }
    } catch {
      if (selectedFeedKey.current !== currentFeedKey) return;
      setAlerts([]);
      setFeedKey(currentFeedKey);
      setStatus("error");
    }
  }, [config.country, locale, currentFeedKey]);

  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = async () => {
      try {
        const items = await alertRepo.getAlerts(config.country, locale);
        if (active && selectedFeedKey.current === currentFeedKey) {
          setAlerts(items);
          setFeedKey(currentFeedKey);
          setStatus("ready");
          if (items.some((item) => !item.evergreen)) {
            void markAlertsSeen(config.country, latestTimestamp(items));
          }
        }
      } catch {
        if (active && selectedFeedKey.current === currentFeedKey) {
          setFeedKey(currentFeedKey);
          setStatus("error");
        }
      }
    };
    void refresh();
    const unsubscribe = subscribeToAlerts(config.country, () => {
      void refresh();
    });
    const interval = setInterval(() => {
      void refresh();
    }, 5 * 60_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      active = false;
      unsubscribe();
      clearInterval(interval);
      subscription.remove();
    };
  }, [config.country, locale, currentFeedKey]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAlerts();
    setRefreshing(false);
  }, [loadAlerts]);

  const isEmpty = alerts.length === 0;
  const isFallback = status === "ready" && alerts.length > 0 && alerts.every((alert) => alert.source === "KlikNiet redactie");
  const filteredAlerts = filter === "all"
    ? alerts
    : filter === "high_risk"
      ? alerts.filter((alert) => alert.risk === "high_risk")
      : alerts.filter((alert) => (alert.category ?? "phishing") === filter);

  let body: React.ReactNode;
  if (status === "loading" || feedKey !== currentFeedKey) {
    body = (
      <EmptyState
        icon="sync-outline"
        title={t("alerts.loading.title")}
        body={t("alerts.loading.body")}
        tone="default"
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
        tone="default"
      />
    );
  } else {
    body = (
      <Stack gap="sm">
        <Row justify="flex-end">
          <Button
            variant="ghost"
            size="sm"
            icon="notifications-outline"
            onPress={() => router.push("/notifications" as Href)}
          >
            {t("alerts.notificationsCta.button")}
          </Button>
        </Row>
        <Surface tone="default" variant="panel" gap="xs">
          <Title>{t("directory.cta.title")}</Title>
          <Body color={colors.textSoft}>{t("directory.cta.body")}</Body>
          <Button
            variant="secondary"
            size="sm"
            icon="search-outline"
            onPress={() => router.push("/directory" as Href)}
          >
            {t("directory.cta.button")}
          </Button>
        </Surface>
        {isFallback ? (
          <Surface tone="quiet" variant="inset" gap="xs">
            <Body color={colors.textSoft}>{t("alerts.fallback.body")}</Body>
          </Surface>
        ) : (
          <FilterStrip>
            {FILTER_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                size="sm"
                label={t(option.labelKey as Parameters<typeof t>[0])}
                variant={filter === option.value ? "active" : "default"}
                onPress={() => setFilter(option.value)}
              />
            ))}
          </FilterStrip>
        )}
        {filteredAlerts.length === 0 ? (
          <EmptyState
            icon="filter-outline"
            title={t("alerts.filter.emptyTitle")}
            body={t("alerts.filter.emptyBody")}
            tone="default"
            action={
              <Button variant="secondary" size="sm" onPress={() => setFilter("all")}>
                {t("alerts.filter.all")}
              </Button>
            }
          />
        ) : (
          filteredAlerts.map((alert, index) => (
            <AlertCard key={alert.id} alert={alert} variant={index === 0 ? "lead" : "brief"} />
          ))
        )}
      </Stack>
    );
  }

  return (
    <Screen
      utilityBar={<EmergencyUtilityBar />}
      topSlot={<TopBar rightLabel={t(countryProfile.labelKey)} />}
      title={t("alerts.title")}
      description={t("alerts.description", { country: t(countryProfile.labelKey) })}
      scrollable={false}
    >
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>
    </Screen>
  );
}

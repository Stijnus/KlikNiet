import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";

import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { EmptyState } from "../../src/components/EmptyState";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { Stack } from "../../src/components/ui/Layout";
import { Body } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { t } from "../../src/i18n/index";
import type { AlertItem } from "../../src/domain/scan";

type FeedStatus = "loading" | "ready" | "error";

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [status, setStatus] = useState<FeedStatus>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const colors = useThemeColors();

  const loadAlerts = useCallback(async () => {
    try {
      const items = await alertRepo.getAlerts();
      setAlerts(items);
      setStatus("ready");
    } catch {
      setAlerts([]);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAlerts();
    setRefreshing(false);
  }, [loadAlerts]);

  const isEmpty = alerts.length === 0;
  const isFallback = status === "ready" && alerts.length > 0 && alerts.every((alert) => alert.source !== "Safeonweb");

  let body: React.ReactNode;
  if (status === "loading") {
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
        body={t("alerts.empty.body")}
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
      description={t("alerts.description")}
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

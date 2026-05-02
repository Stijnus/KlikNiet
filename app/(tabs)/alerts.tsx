import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import { AlertCard } from "../../src/components/AlertCard";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { colors } from "../../src/theme/tokens";
import { Stack, Box } from "../../src/components/ui/Layout";
import { Body, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { t } from "../../src/i18n/index";
import type { AlertItem } from "../../src/domain/scan";
import { Button } from "../../src/components/Button";

type FeedStatus = "loading" | "ready" | "error";

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [status, setStatus] = useState<FeedStatus>("loading");

  const loadAlerts = async () => {
    setStatus("loading");
    try {
      const items = await alertRepo.getAlerts();
      setAlerts(items);
      setStatus("ready");
    } catch {
      setAlerts([]);
      setStatus("error");
    }
  };

  useEffect(() => { void loadAlerts(); }, []);

  const isEmpty = alerts.length === 0;
  const isFallback = status === "ready" && alerts.length > 0 && alerts.every((alert) => alert.source !== "Safeonweb");

  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow={t("alerts.eyebrow")}
      title={t("alerts.title")}
      description={t("alerts.description")}
    >
      {status === "loading" ? (
        <Surface tone="muted" variant="panel" gap="md">
          <Stack align="center" gap="sm">
            <Box
              background={colors.secondaryContainer}
              radius={18}
              width={48}
              height={48}
              align="center"
              justify="center"
            >
              <Ionicons name="sync-outline" size={24} color={colors.primary} />
            </Box>
            <Title>{t("alerts.loading.title")}</Title>
            <Body color={colors.textSoft} align="center">
              {t("alerts.loading.body")}
            </Body>
          </Stack>
        </Surface>
      ) : status === "error" ? (
        <Surface tone="critical" variant="panel" gap="md">
          <Stack align="center" gap="sm">
            <Box
              background={colors.errorContainer}
              radius={18}
              width={48}
              height={48}
              align="center"
              justify="center"
            >
              <Ionicons name="cloud-offline-outline" size={24} color={colors.error} />
            </Box>
            <Title>{t("alerts.error.title")}</Title>
            <Body color={colors.textSoft} align="center">
              {t("alerts.error.body")}
            </Body>
            <Button variant="secondary" size="sm" icon="refresh-outline" onPress={loadAlerts}>
              {t("alerts.error.retry")}
            </Button>
          </Stack>
        </Surface>
      ) : isEmpty ? (
        <Surface tone="muted" variant="panel" gap="md">
          <Stack align="center" gap="sm">
            <Box
              background={colors.secondaryContainer}
              radius={18}
              width={48}
              height={48}
              align="center"
              justify="center"
            >
              <Ionicons name="shield-checkmark-outline" size={24} color={colors.primary} />
            </Box>
            <Title>{t("alerts.empty.title")}</Title>
            <Body color={colors.textSoft} align="center">
              {t("alerts.empty.body")}
            </Body>
          </Stack>
        </Surface>
      ) : (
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
      )}
    </Screen>
  );
}

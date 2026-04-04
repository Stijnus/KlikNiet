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

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  useEffect(() => {
    alertRepo.getAlerts().then(setAlerts).catch(() => {
      // empty state already shown
    });
  }, []);

  const isEmpty = alerts.length === 0;

  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow={t("alerts.eyebrow")}
      title={t("alerts.title")}
      description={t("alerts.description")}
    >
      {isEmpty ? (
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
          {alerts.map((alert, index) => (
            <AlertCard key={alert.id} alert={alert} variant={index === 0 ? "lead" : "brief"} />
          ))}
        </Stack>
      )}
    </Screen>
  );
}

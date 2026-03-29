import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import { AlertCard } from "../../src/components/AlertCard";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { colors } from "../../src/theme/tokens";
import { Stack } from "../../src/components/ui/Layout";
import { Body, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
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
      eyebrow="Live updates"
      title="Recente meldingen"
      description="Een gecureerde feed met phishingpatronen die nu extra aandacht vragen."
    >
      {isEmpty ? (
        <Surface tone="muted" variant="panel" gap="md">
          <Stack align="center" gap="sm">
            <Ionicons name="checkmark-circle-outline" size={32} color={colors.primary} />
            <Title>Geen actieve meldingen</Title>
            <Body color={colors.textSoft} align="center">
              Er zijn momenteel geen phishingmeldingen voor België. Geen nieuws is goed nieuws.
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

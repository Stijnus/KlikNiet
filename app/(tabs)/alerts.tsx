import { Ionicons } from "@expo/vector-icons";

import { AlertCard } from "../../src/components/AlertCard";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { getAlerts } from "../../src/repositories/alerts";
import { colors } from "../../src/theme/tokens";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";

const alerts = getAlerts();
const isEmpty = alerts.length === 0;

export default function AlertsScreen() {
  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Live updates"
      title="Recente meldingen"
      description="Een gecureerde feed met phishingpatronen die nu extra aandacht vragen."
    >
      <Row gap="sm" align="flex-start">
        <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
        </Box>
        <Stack flex={1} gap={2}>
          <Title>Vandaag extra relevant</Title>
          <Body color={colors.textSoft}>
            Deze feed blijft lokaal gecureerd in v1, zodat de app ook zonder backend bruikbaar blijft.
          </Body>
        </Stack>
      </Row>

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

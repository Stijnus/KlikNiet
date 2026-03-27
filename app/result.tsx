import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
import { Cell } from "../src/components/Cell";
import { FlowHeader } from "../src/components/FlowHeader";
import { RiskBadge } from "../src/components/RiskBadge";
import { Screen } from "../src/components/Screen";
import { getEmergencyActions } from "../src/repositories/emergency";
import { useAppState } from "../src/state/app-state";
import { colors } from "../src/theme/tokens";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";

const flowLabels = {
  link: "Linkscan",
  phone: "Nummercheck",
  screenshot: "Screenshotcheck",
};

export default function ResultScreen() {
  const { currentResult } = useAppState();

  if (!currentResult) {
    return (
      <Screen
        topSlot={<FlowHeader />}
        eyebrow="Analyse"
        title="Nog geen resultaat beschikbaar"
        description="Voer eerst een controle uit voordat je deze resultaatpagina opent."
      >
        <Surface tone="default" variant="panel" gap="md">
          <Body color={colors.textSecondary}>
            De resultaatpagina toont alleen een afgeronde scan. Ga terug naar home en start een nieuwe controle.
          </Body>
          <Button onPress={() => router.replace("/")}>Terug naar home</Button>
        </Surface>
      </Screen>
    );
  }

  const emergencyActions = getEmergencyActions(currentResult.risk, currentResult.kind);
  const requiresEmergency = currentResult.risk === "high_risk" || currentResult.risk === "suspicious";

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Analyse voltooid"
      title="Resultaat van de scan"
      description="Gebruik het resultaat als veiligheidscheck, niet als juridisch of forensisch oordeel."
    >
      <Surface tone={requiresEmergency ? "critical" : "tint"} variant="hero" gap="md">
        <Row justify="space-between" align="center">
          <RiskBadge risk={currentResult.risk} />
          <Meta color={requiresEmergency ? colors.danger : colors.textSoft}>{flowLabels[currentResult.kind]}</Meta>
        </Row>
        <Stack gap="xs">
          <Headline>{currentResult.headline}</Headline>
          <Body color={colors.textSecondary}>{currentResult.summary}</Body>
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Row gap="xs">
          <Ionicons name="search-outline" size={16} color={colors.primary} />
          <Title>Waarom we dit denken</Title>
        </Row>
        <Stack gap="sm">
          {currentResult.reasons.map((reason) => (
            <Cell
              key={reason.id}
              title={reason.label}
              subtitle={reason.detail}
              icon="alert-circle"
              iconColor={reason.severity === "high_risk" ? colors.danger : colors.primary}
              style={{ alignItems: "flex-start" }}
            />
          ))}
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Title>Waargenomen details</Title>
        <Stack gap="sm">
          {currentResult.evidence.map((item) => (
            <Row key={`${item.label}-${item.value}`} justify="space-between" align="flex-start">
              <Meta color={colors.textSoft}>{item.label}</Meta>
              <Body color={item.highlighted ? colors.danger : colors.text} style={{ flex: 1, textAlign: "right" }}>
                {item.value}
              </Body>
            </Row>
          ))}
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Title>Wat je nu best doet</Title>
        <Stack gap="sm">
          {currentResult.recommendedActions.map((action) => (
            <Cell
              key={action.id}
              title={action.label}
              subtitle={action.detail}
              icon={action.tone === "danger" ? "warning-outline" : "checkmark-circle-outline"}
              iconColor={action.tone === "danger" ? colors.danger : colors.primary}
              style={{ alignItems: "flex-start" }}
            />
          ))}
        </Stack>
      </Surface>

      <Stack gap="xs">
        {requiresEmergency ? (
          <Button variant={currentResult.risk === "high_risk" ? "danger" : "primary"} onPress={() => router.push("/nood")}>
            Open noodstappen
          </Button>
        ) : (
          <Button onPress={() => router.replace("/")}>Terug naar home</Button>
        )}
        {emergencyActions.length > 0 ? (
          <Button variant="ghost" onPress={() => router.push("/nood")}>
            Officiële hulpkanalen
          </Button>
        ) : null}
      </Stack>
    </Screen>
  );
}

import { useCallback } from "react";
import { BackHandler } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
import { Cell } from "../src/components/Cell";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { colors } from "../src/theme/tokens";

const suspiciousSignals = [
  "Onbekend internationaal nummer zonder context",
  "Dwingende voicemail of WhatsApp met tijdsdruk",
  "Vraag om codes, betalingen of identiteitsgegevens",
];

function NumberCheckScreen() {
  const { phoneFlow, setPhoneNumber, loadExamplePhoneNumber, analyzePhoneFlow } = useAppState();
  const isValidating = phoneFlow.status === "validating";
  const canAnalyze = !!phoneFlow.input.raw.trim() && !isValidating;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        router.replace("/");
        return true;
      });
      return () => subscription.remove();
    }, [])
  );

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Controleer nu"
      title="Controleer een telefoonnummer"
      description="Onverwachte oproepen en chatberichten gebruiken vaak vertrouwen en urgentie tegelijk."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="call-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Nummer invullen</Title>
            <Meta color={colors.textSoft}>
              {phoneFlow.status === "ready"
                ? "Het formaat is leesbaar en klaar voor controle."
                : "We doen geen live opzoeking van eigenaars. Dit blijft een transparante format- en risicocheck."}
            </Meta>
          </Stack>
        </Row>

        <InputField
          label="Telefoonnummer"
          placeholder="+32 4xx xx xx xx"
          value={phoneFlow.input.raw}
          onChangeText={setPhoneNumber}
          error={phoneFlow.error}
          helperText="Gebruik spaties of streepjes als dat voor jou leesbaarder is."
          keyboardType="phone-pad"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
        />

        <Stack gap="xs">
          <Button variant="ghost" onPress={loadExamplePhoneNumber}>
            Gebruik voorbeeldnummer
          </Button>
          {phoneFlow.status === "error" ? (
            <Button
              variant="ghost"
              icon="refresh-outline"
              onPress={() => setPhoneNumber(phoneFlow.input.raw)}
              accessibilityLabel="Probeer opnieuw"
            >
              Probeer opnieuw
            </Button>
          ) : null}
          {isValidating ? <ValidatingSkeleton /> : null}
          <Button
            icon="call"
            disabled={!canAnalyze}
            onPress={async () => {
              if (await analyzePhoneFlow()) {
                router.push("/result");
              }
            }}
          >
            Controleer nummer
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="xs">
          <Ionicons name="alert-circle-outline" size={16} color={colors.tertiary} />
          <Title>Voor je reageert</Title>
        </Row>
        <Stack gap="sm">
          {suspiciousSignals.map((item) => (
            <Cell key={item} title={item} icon="alert" iconColor={colors.primary} style={{ alignItems: "flex-start" }} />
          ))}
        </Stack>
      </Surface>

      {phoneFlow.input.normalized ? (
        <Surface tone="default" variant="panel" gap="sm">
          <Title>Genormaliseerd nummer</Title>
          <Body color={colors.textSecondary}>{phoneFlow.input.normalized}</Body>
        </Surface>
      ) : null}
    </Screen>
  );
}

export default function NumberCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <NumberCheckScreen />
    </ErrorBoundary>
  );
}

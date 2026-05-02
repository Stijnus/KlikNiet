import { useCallback } from "react";
import { BackHandler } from "react-native";
import { router, useFocusEffect } from "expo-router";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { iconContainers, radii } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";

function EmailHeaderCheckScreen() {
  const { emailHeaderFlow, setEmailHeaderInput, analyzeEmailHeaderFlow } = useAppState();
  const themeColors = useThemeColors();
  const isValidating = emailHeaderFlow.status === "validating";
  const canAnalyze = !!emailHeaderFlow.input.raw.trim() && !isValidating;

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
      title="Controleer e-mailheaders"
      description="Plak de volledige e-mailheaders. Je vindt deze in de 'toon origineel' of 'headerinformatie' van je e-mailclient."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={themeColors.primary} radius="xs" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
            <Icon name="mail-outline" size="xl" color={themeColors.textInverse} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Headers plakken</Title>
            <Meta color={themeColors.textSoft}>Kopieer de ruwe e-mailheaders en plak die hieronder.</Meta>
          </Stack>
        </Row>

        <InputField
          label="E-mailheaders"
          placeholder="Plak hier de volledige e-mailheaders (vanaf 'Delivered-To:' of 'Received:')…"
          value={emailHeaderFlow.input.raw}
          onChangeText={setEmailHeaderInput}
          error={emailHeaderFlow.error}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={10000}
        />

        <Stack gap="xs">
          {emailHeaderFlow.status === "error" ? (
            <Button
              variant="ghost"
              size="sm"
              icon="refresh-outline"
              onPress={() => setEmailHeaderInput(emailHeaderFlow.input.raw)}
              accessibilityLabel="Probeer opnieuw"
            >
              Probeer opnieuw
            </Button>
          ) : null}
          {isValidating ? <ValidatingSkeleton /> : null}
          <Button
            icon="search"
            disabled={!canAnalyze}
            onPress={async () => {
              if (await analyzeEmailHeaderFlow()) {
                router.push("/result");
              }
            }}
          >
            Controleer headers
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.primary} radius="xs" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="eye-outline" size="md" color={themeColors.textInverse} />
          </Box>
          <Title>Waar we op letten</Title>
        </Row>
        <Stack gap="sm">
          {[
            "SPF-, DKIM- en DMARC-authenticatie",
            "Afwijkend antwoord- of terugkeeradres",
            "Doorstuur via verdachte landen",
            "Bekende bulkverzendtools (X-Mailer)",
          ].map((item) => (
            <Row key={item} gap="sm" align="center">
              <Box background={themeColors.primary} radius="xs" width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
                <Icon name="checkmark" size="xs" color={themeColors.textInverse} />
              </Box>
              <Body color={themeColors.textSoft} style={{ flex: 1 }}>{item}</Body>
            </Row>
          ))}
        </Stack>
      </Surface>
    </Screen>
  );
}

export default function EmailHeaderCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <EmailHeaderCheckScreen />
    </ErrorBoundary>
  );
}

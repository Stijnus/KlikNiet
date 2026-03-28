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

function LinkCheckScreen() {
  const { linkFlow, setLinkInput, pasteLinkFromClipboard, loadExampleLink, analyzeLinkFlow } = useAppState();
  const isValidating = linkFlow.status === "validating";
  const canAnalyze = !!linkFlow.input.raw.trim() && !isValidating;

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
      title="Controleer een link"
      description="Plak een URL hier. Klik niet eerst op de link. Wij beoordelen alleen de structuur van wat je invoert."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="link-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Link plakken</Title>
            <Meta color={colors.textSoft}>
              {linkFlow.status === "ready"
                ? "Deze link kan technisch worden gelezen en is klaar voor controle."
                : "Plak de volledige link of domeinnaam. We openen niets automatisch."}
            </Meta>
          </Stack>
        </Row>

        <InputField
          label="URL"
          placeholder="https://voorbeeld.be"
          value={linkFlow.input.raw}
          onChangeText={setLinkInput}
          error={linkFlow.error}
          helperText="Voorbeelden: banklogin, pakketmelding, itsme-verificatie."
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={2048}
        />

        <Stack gap="xs">
          <Button variant="secondary" icon="clipboard-outline" onPress={() => void pasteLinkFromClipboard()}>
            Plak uit klembord
          </Button>
          <Button variant="ghost" onPress={loadExampleLink}>
            Gebruik voorbeeldlink
          </Button>
          {linkFlow.status === "error" ? (
            <Button
              variant="ghost"
              icon="refresh-outline"
              onPress={() => setLinkInput(linkFlow.input.raw)}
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
              if (await analyzeLinkFlow()) {
                router.push("/result");
              }
            }}
          >
            Controleer link
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="xs">
          <Ionicons name="eye-outline" size={16} color={colors.primary} />
          <Title>Waar we op letten</Title>
        </Row>
        <Stack gap="sm">
          {[
            "Ongewone domeinen of subdomeinen",
            "Verkorte links en misleidende merknamen",
            "Onveilige protocollen, verborgen omleidingen of nep-logins",
          ].map((item) => (
            <Cell key={item} title={item} icon="checkmark" iconColor={colors.primary} />
          ))}
        </Stack>
      </Surface>

      {linkFlow.input.normalized ? (
        <Surface tone="default" variant="panel" gap="sm">
          <Title>Genormaliseerde link</Title>
          <Body color={colors.textSecondary}>{linkFlow.input.normalized}</Body>
        </Surface>
      ) : null}
    </Screen>
  );
}

export default function LinkCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <LinkCheckScreen />
    </ErrorBoundary>
  );
}

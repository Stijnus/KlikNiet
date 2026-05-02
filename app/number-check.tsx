import { useCallback } from "react";
import { BackHandler, StyleSheet } from "react-native";
import { router, useFocusEffect } from "expo-router";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { IconBadge } from "../src/components/IconBadge";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";

const suspiciousSignals = [
  "Onbekend internationaal nummer zonder context",
  "Dwingende voicemail of WhatsApp met tijdsdruk",
  "Vraag om codes, betalingen of identiteitsgegevens",
];

function NumberCheckScreen() {
  const { phoneFlow, setPhoneNumber, loadExamplePhoneNumber, analyzePhoneFlow } = useAppState();
  const colors = useThemeColors();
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
      eyebrow={t("numberCheck.eyebrow")}
      title={t("numberCheck.title")}
      description={t("numberCheck.description")}
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <IconBadge icon="call-outline" size="lg" />
          <Stack flex={1} gap={2}>
            <Title>{t("numberCheck.card.title")}</Title>
            <Meta color={colors.textSoft}>
              {phoneFlow.status === "ready"
                ? t("numberCheck.card.ready")
                : t("numberCheck.card.invalid")}
            </Meta>
          </Stack>
        </Row>

        <InputField
          label={t("numberCheck.input.label")}
          placeholder={t("numberCheck.input.placeholder")}
          value={phoneFlow.input.raw}
          onChangeText={setPhoneNumber}
          error={phoneFlow.error}
          helperText={t("numberCheck.input.helper")}
          keyboardType="phone-pad"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
        />

        <Stack gap="xs">
          <Button variant="ghost" size="sm" onPress={loadExamplePhoneNumber}>
            {t("numberCheck.btn.example")}
          </Button>
          {phoneFlow.status === "error" ? (
            <Button
              variant="ghost"
              size="sm"
              icon="refresh-outline"
              onPress={() => setPhoneNumber(phoneFlow.input.raw)}
              accessibilityLabel={t("numberCheck.btn.retry")}
            >
              {t("numberCheck.btn.retry")}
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
            {t("numberCheck.btn.analyze")}
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <IconBadge icon="eye-outline" size="md" />
          <Title>Voor je reageert</Title>
        </Row>
        <Stack gap="sm">
          {suspiciousSignals.map((item) => (
            <Row key={item} gap="sm" align="center">
              <IconBadge
                icon="warning-outline"
                size="sm"
                iconSize="xs"
                background={colors.tertiaryFixed}
                iconColor={colors.tertiary}
              />
              <Body color={colors.textSoft} style={{ flex: 1 }}>{item}</Body>
            </Row>
          ))}
        </Stack>
      </Surface>

      {phoneFlow.input.normalized ? (
        <Surface tone="default" variant="panel" gap="sm">
          <Title>Genormaliseerd nummer</Title>
          <Body color={colors.textSoft} style={styles.normalizedValue}>
            {phoneFlow.input.normalized}
          </Body>
        </Surface>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  normalizedValue: {
    minWidth: 0,
    flexShrink: 1,
  },
});

export default function NumberCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <NumberCheckScreen />
    </ErrorBoundary>
  );
}

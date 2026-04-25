import { useCallback } from "react";
import { BackHandler, StyleSheet } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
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
import { t } from "../src/i18n/index";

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
      eyebrow={t("linkCheck.eyebrow")}
      title={t("linkCheck.title")}
      description={t("linkCheck.description")}
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="link-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("linkCheck.card.title")}</Title>
            <Meta color={colors.textSoft}>
              {linkFlow.status === "ready"
                ? t("linkCheck.card.ready")
                : t("linkCheck.card.invalid")}
            </Meta>
          </Stack>
        </Row>

        <InputField
          label={t("linkCheck.input.label")}
          placeholder={t("linkCheck.input.placeholder")}
          value={linkFlow.input.raw}
          onChangeText={setLinkInput}
          error={linkFlow.error}
          helperText={t("linkCheck.input.helper")}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={2048}
        />

        <Stack gap="xs">
          <Button variant="secondary" size="sm" icon="clipboard-outline" onPress={() => void pasteLinkFromClipboard()}>
            {t("linkCheck.btn.paste")}
          </Button>
          <Button variant="ghost" size="sm" onPress={loadExampleLink}>
            {t("linkCheck.btn.example")}
          </Button>
          {linkFlow.status === "error" ? (
            <Button
              variant="ghost"
              size="sm"
              icon="refresh-outline"
              onPress={() => setLinkInput(linkFlow.input.raw)}
              accessibilityLabel={t("linkCheck.btn.retry")}
            >
              {t("linkCheck.btn.retry")}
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
            {t("linkCheck.btn.analyze")}
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={colors.secondaryContainer} radius={12} width={36} height={36} align="center" justify="center">
            <Ionicons name="eye-outline" size={18} color={colors.primary} />
          </Box>
          <Title>Waar we op letten</Title>
        </Row>
        <Stack gap="sm">
          {[
            "Ongewone domeinen of subdomeinen",
            "Verkorte links en misleidende merknamen",
            "Onveilige protocollen, verborgen omleidingen of nep-logins",
          ].map((item) => (
            <Row key={item} gap="sm" align="center">
              <Box background={colors.secondaryContainer} radius={8} width={28} height={28} align="center" justify="center">
                <Ionicons name="checkmark" size={14} color={colors.primary} />
              </Box>
              <Body color={colors.textSecondary} style={{ flex: 1 }}>{item}</Body>
            </Row>
          ))}
        </Stack>
      </Surface>

      {linkFlow.input.normalized ? (
        <Surface tone="default" variant="panel" gap="sm">
          <Title>Genormaliseerde link</Title>
          <Body color={colors.textSecondary} style={styles.normalizedValue}>
            {linkFlow.input.normalized}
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

export default function LinkCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <LinkCheckScreen />
    </ErrorBoundary>
  );
}

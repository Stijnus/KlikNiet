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
import { iconContainers } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";

function EmailHeaderCheckScreen() {
  const { emailHeaderFlow, setEmailHeaderInput, pasteEmailHeaderFromClipboard, analyzeEmailHeaderFlow } = useAppState();
  const themeColors = useThemeColors();
  const t = useT();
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
      eyebrow={t("emailHeaderCheck.eyebrow")}
      title={t("emailHeaderCheck.title")}
      description={t("emailHeaderCheck.subtitle")}
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
            <Icon name="mail-outline" size="xl" color={themeColors.jade} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("emailHeaderCheck.pasteTitle")}</Title>
            <Meta color={themeColors.textSoft}>{t("emailHeaderCheck.pasteHint")}</Meta>
          </Stack>
        </Row>

        <InputField
          label={t("emailHeaderCheck.inputLabel")}
          placeholder={t("emailHeaderCheck.inputPlaceholder")}
          value={emailHeaderFlow.input.raw}
          onChangeText={setEmailHeaderInput}
          error={emailHeaderFlow.error}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={10000}
        />

        <Stack gap="xs">
          <Button variant="secondary" size="sm" icon="clipboard-outline" onPress={() => void pasteEmailHeaderFromClipboard()}>
            {t("emailHeaderCheck.btn.paste")}
          </Button>
          {emailHeaderFlow.status === "error" ? (
            <Button
              variant="ghost"
              size="sm"
              icon="refresh-outline"
              onPress={() => setEmailHeaderInput(emailHeaderFlow.input.raw)}
              accessibilityLabel={t("emailHeaderCheck.retryA11y")}
            >
              {t("emailHeaderCheck.retryA11y")}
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
            {t("emailHeaderCheck.analyzeButton")}
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="eye-outline" size="md" color={themeColors.jade} />
          </Box>
          <Title>{t("emailHeaderCheck.eyePanel.title")}</Title>
        </Row>
        <Stack gap="sm">
          {[
            t("emailHeaderCheck.eyePanel.item1"),
            t("emailHeaderCheck.eyePanel.item2"),
            t("emailHeaderCheck.eyePanel.item3"),
            t("emailHeaderCheck.eyePanel.item4"),
          ].map((item) => (
            <Row key={item} gap="sm" align="center">
              <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
                <Icon name="checkmark" size="xs" color={themeColors.jade} />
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

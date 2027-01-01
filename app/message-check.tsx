import { useCallback } from "react";
import { Alert, BackHandler, Linking } from "react-native";
import { router, useFocusEffect } from "expo-router";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { SegmentedControl } from "../src/components/SegmentedControl";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { useConfig } from "../src/state/ConfigContext";
import { iconContainers } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";
import type { MessageSource } from "../src/domain/scan";

function MessageCheckScreen() {
  const { messageFlow, setMessageInput, setMessageSource, pasteMessageFromClipboard, loadExampleMessage, analyzeMessageFlow } = useAppState();
  const config = useConfig();
  const themeColors = useThemeColors();
  const t = useT();
  const isValidating = messageFlow.status === "validating";
  const whatsappBotNumber = (process.env.EXPO_PUBLIC_WHATSAPP_BOT_NUMBER ?? "").replace(/[^\d]/g, "");

  function handleOpenWhatsAppBot() {
    if (!whatsappBotNumber) {
      Alert.alert(t("whatsappBot.notConfiguredTitle"), t("whatsappBot.notConfiguredBody"));
      return;
    }
    const url = `https://wa.me/${whatsappBotNumber}?text=${encodeURIComponent(t("whatsappBot.prefill"))}`;
    void Linking.openURL(url).catch(() => {});
  }

  const sourceOptions = [
    { value: "sms" as MessageSource, label: "SMS" },
    { value: "whatsapp" as MessageSource, label: "WhatsApp" },
    { value: "email" as MessageSource, label: "E-mail" },
    { value: "messenger" as MessageSource, label: "Messenger" },
    { value: "other" as MessageSource, label: t("messageCheck.source.other") },
  ];
  const canAnalyze = !!messageFlow.input.raw.trim() && !isValidating;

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
      eyebrow={t("messageCheck.eyebrow")}
      title={t("messageCheck.title")}
      description={t("messageCheck.description")}
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
            <Icon name="chatbubble-outline" size="xl" color={themeColors.jade} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("messageCheck.card.title")}</Title>
            <Meta color={themeColors.textSoft}>{t("messageCheck.card.hint")}</Meta>
          </Stack>
        </Row>

        <Stack gap="sm">
          <Label color={themeColors.textSoft}>{t("messageCheck.channel.label")}</Label>
          <SegmentedControl
            options={sourceOptions}
            value={messageFlow.input.source}
            onChange={setMessageSource}
            accessibilityLabel={t("messageCheck.channel.label")}
          />
        </Stack>

        <InputField
          label={t("messageCheck.input.label")}
          placeholder={t("messageCheck.input.placeholder")}
          value={messageFlow.input.raw}
          onChangeText={setMessageInput}
          error={messageFlow.error}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={4000}
        />

        <Stack gap="xs">
          <Button variant="secondary" size="sm" icon="clipboard-outline" onPress={() => void pasteMessageFromClipboard()}>
            {t("messageCheck.btn.paste")}
          </Button>
          <Button variant="ghost" size="sm" onPress={loadExampleMessage}>
            {t("messageCheck.btn.example")}
          </Button>
          {messageFlow.status === "error" ? (
            <Button
              variant="ghost"
              size="sm"
              icon="refresh-outline"
              onPress={() => setMessageInput(messageFlow.input.raw)}
              accessibilityLabel={t("messageCheck.retryA11y")}
            >
              {t("messageCheck.retryA11y")}
            </Button>
          ) : null}
          {isValidating ? <ValidatingSkeleton /> : null}
          <Button
            icon="search"
            disabled={!canAnalyze}
            onPress={async () => {
              if (await analyzeMessageFlow()) {
                router.push("/result");
              }
            }}
          >
            {t("messageCheck.analyzeButton")}
          </Button>
        </Stack>
      </Surface>

      {config.featureFlags.enableWhatsAppBot ? (
        <Surface tone="accent" variant="panel" gap="sm">
          <Row gap="sm" align="center">
            <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="logo-whatsapp" size="md" color={themeColors.jade} />
            </Box>
            <Stack flex={1} gap={1}>
              <Title>{t("whatsappBot.title")}</Title>
              <Meta color={themeColors.textSoft}>{t("whatsappBot.subtitle")}</Meta>
            </Stack>
          </Row>
          <Button
            variant="secondary"
            size="sm"
            icon="logo-whatsapp"
            onPress={handleOpenWhatsAppBot}
          >
            {t("whatsappBot.btn.open")}
          </Button>
        </Surface>
      ) : null}

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="eye-outline" size="md" color={themeColors.jade} />
          </Box>
          <Title>{t("messageCheck.eyePanel.title")}</Title>
        </Row>
        <Stack gap="sm">
          {[
            t("messageCheck.eyePanel.item1"),
            t("messageCheck.eyePanel.item2"),
            t("messageCheck.eyePanel.item3"),
            t("messageCheck.eyePanel.item4"),
          ].map((item) => (
            <Row key={item} gap="sm" align="center">
              <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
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

export default function MessageCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <MessageCheckScreen />
    </ErrorBoundary>
  );
}

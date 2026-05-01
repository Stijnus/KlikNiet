import { useCallback } from "react";
import { BackHandler, StyleSheet, TouchableOpacity } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { colors, radii, spacing } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";
import type { MessageSource } from "../src/domain/scan";

const SOURCE_OPTIONS: { value: MessageSource; label: string }[] = [
  { value: "sms", label: "SMS" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "E-mail" },
  { value: "messenger", label: "Messenger" },
  { value: "other", label: "Anders" },
];

function MessageCheckScreen() {
  const { messageFlow, setMessageInput, setMessageSource, loadExampleMessage, analyzeMessageFlow } = useAppState();
  const themeColors = useThemeColors();
  const isValidating = messageFlow.status === "validating";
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
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="chatbubble-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("messageCheck.card.title")}</Title>
            <Meta color={colors.textSoft}>{t("messageCheck.card.hint")}</Meta>
          </Stack>
        </Row>

        <Stack gap="sm">
          <Label color={colors.textSoft}>{t("messageCheck.channel.label")}</Label>
          <Row gap="xs" style={styles.sourceRow}>
            {SOURCE_OPTIONS.map((opt) => {
              const active = messageFlow.input.source === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => setMessageSource(opt.value)}
                  accessibilityRole="button"
                  accessibilityLabel={`Kanaal: ${opt.label}`}
                  style={[
                    styles.sourceChip,
                    { backgroundColor: themeColors.surfaceContainerHigh },
                    active && { backgroundColor: themeColors.secondaryContainer },
                  ]}
                >
                  <Meta color={active ? themeColors.primary : themeColors.textSoft}>{opt.label}</Meta>
                </TouchableOpacity>
              );
            })}
          </Row>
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
          <Button variant="ghost" size="sm" onPress={loadExampleMessage}>
            {t("messageCheck.btn.example")}
          </Button>
          {messageFlow.status === "error" ? (
            <Button
              variant="ghost"
              size="sm"
              icon="refresh-outline"
              onPress={() => setMessageInput(messageFlow.input.raw)}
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
              if (await analyzeMessageFlow()) {
                router.push("/result");
              }
            }}
          >
            Analyseer bericht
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
            "Druk- en urgentietaal",
            "Vragen om codes, wachtwoorden of betalingen",
            "Imitatie van banken, overheid of itsme",
            "Verdachte links in de berichttekst",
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  sourceRow: {
    flexWrap: "wrap",
  },
  sourceChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
  },
  sourceChipActive: {
    backgroundColor: colors.secondaryContainer,
  },
});

export default function MessageCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <MessageCheckScreen />
    </ErrorBoundary>
  );
}

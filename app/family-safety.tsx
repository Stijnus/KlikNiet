import { useEffect, useState } from "react";
import { Platform, Share, StyleSheet, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Surface } from "../src/components/ui/Surface";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { useProfile, useUpdateProfile } from "../src/state/ProfileContext";
import { useTheme } from "../src/theme/ThemeContext";
import { iconContainers, radii, spacing, typography } from "../src/theme/tokens";
import { FAMILY_RULE_KEYS, buildFamilyChecklistShareText } from "../src/utils/family-safety";
import { useT } from "../src/i18n/index";

function FamilySafetyScreen() {
  const { colors, isDark } = useTheme();
  const profile = useProfile();
  const updateProfile = useUpdateProfile();
  const t = useT();

  const [codeword, setCodeword] = useState(profile.familyCodeword);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCodeword(profile.familyCodeword);
  }, [profile.familyCodeword]);

  async function handleShareChecklist() {
    const message = buildFamilyChecklistShareText();
    setCopied(false);

    if (Platform.OS !== "web") {
      try {
        await Share.share({ message });
        return;
      } catch {
        // Fall through to clipboard copy
      }
    }

    await Clipboard.setStringAsync(message);
    setCopied(true);
  }

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("familySafety.eyebrow")}
      title={t("familySafety.title")}
      description={t("familySafety.description")}
    >
      <Surface tone="default" variant="editorial" padding="md" gap="md">
        <Row gap="sm" align="center">
          <Box
            background={colors.mint}
            radius="pill"
            width={iconContainers.lg}
            height={iconContainers.lg}
            align="center"
            justify="center"
          >
            <Icon name="lock-closed-outline" size="xl" color={colors.onMint} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("familySafety.codeword.title")}</Title>
            <Meta color={colors.textSoft}>{t("familySafety.codeword.privacy")}</Meta>
          </Stack>
        </Row>

        <Body color={colors.textSoft}>{t("familySafety.codeword.explanation")}</Body>

        <View
          style={[
            styles.codewordBox,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.borderSoft,
            },
          ]}
        >
          <Stack gap={2}>
            <Meta color={colors.textSoft}>{t("familySafety.codeword.label")}</Meta>
            <TextInput
              value={codeword}
              onChangeText={setCodeword}
              onBlur={() => { void updateProfile({ familyCodeword: codeword }); }}
              placeholder={t("familySafety.codeword.placeholder")}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={t("familySafety.codeword.label")}
              style={[typography.body, styles.input, { color: colors.text }]}
            />
          </Stack>
        </View>
      </Surface>

      <Stack gap="sm">
        <Title>{t("familySafety.rules.title")}</Title>
        <View
          style={[
            styles.rulesSheet,
            {
              backgroundColor: colors.pineDark,
              borderWidth: isDark ? 1 : 0,
              borderColor: colors.borderSoft,
            },
          ]}
        >
          {FAMILY_RULE_KEYS.map((key, index) => (
            <View key={key}>
              {index > 0 ? <View style={[styles.ruleHairline, { backgroundColor: colors.pineHairline }]} /> : null}
              <View style={styles.ruleRow}>
                <Text style={[styles.ruleNum, { color: colors.mint }]}>0{index + 1}</Text>
                <Text style={[styles.ruleText, { color: colors.onPineDark }]}>{t(key)}</Text>
              </View>
            </View>
          ))}
        </View>
      </Stack>

      <Stack gap="xs">
        <Button
          variant="primary"
          size="lg"
          icon={Platform.OS === "web" ? "copy-outline" : "share-outline"}
          onPress={() => { void handleShareChecklist(); }}
        >
          {Platform.OS === "web" ? t("familySafety.copyButton") : t("familySafety.shareButton")}
        </Button>
        <Meta color={colors.textSoft} align="center">
          {t("familySafety.share.noCodewordNote")}
        </Meta>
        {copied ? (
          <Surface
            tone="muted"
            variant="panel"
            padding="sm"
            style={{ backgroundColor: colors.successSoft }}
          >
            <Row gap="xs" align="center" justify="center">
              <Icon name="checkmark-circle-outline" size="md" color={colors.success} />
              <Body color={colors.success} weight="600">{t("familySafety.copied")}</Body>
            </Row>
          </Surface>
        ) : null}
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  codewordBox: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  input: {
    padding: 0,
    margin: 0,
  },
  rulesSheet: {
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  ruleHairline: {
    height: 1,
  },
  ruleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 12,
    gap: 12,
  },
  ruleNum: {
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 15,
    lineHeight: 20,
    width: 24,
  },
  ruleText: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
});

export default function FamilySafetyScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <FamilySafetyScreen />
    </ErrorBoundary>
  );
}

import { useState } from "react";
import { router, type Href } from "expo-router";
import * as Linking from "expo-linking";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Chip } from "../../src/components/Chip";
import { FilterStrip } from "../../src/components/FilterStrip";
import { Icon } from "../../src/components/Icon";
import { LatestAlertsSection } from "../../src/components/LatestAlertsSection";
import { TopBar } from "../../src/components/TopBar";
import {
  EMERGENCY_SCENARIOS,
  getBankFraudLines,
  getEmergencyActions,
  getEmergencyChecklist,
  getScenarioChecklist,
  type EmergencyScenario,
} from "../../src/repositories/emergency";
import { useAppState } from "../../src/state/app-state";
import { useConfig } from "../../src/state/ConfigContext";
import { useProfile } from "../../src/state/ProfileContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { layout, opacity, radii, spacing } from "../../src/theme/tokens";
import { getRiskLabel } from "../../src/theme/risk-visuals";
import { toTelHref } from "../../src/utils/phone-tel";
import { useT } from "../../src/i18n/index";
import type { TranslationKey } from "../../src/i18n/types";

function splitLabelAndPhone(raw: string): { name: string; phone: string | null } {
  const paren = raw.match(/^(.*?)\s*\(([+\d\s]+)\)\s*$/);
  if (paren) return { name: paren[1].trim(), phone: paren[2].trim() };
  const colon = raw.match(/^(.*?):\s*([+\d\s]+)$/);
  if (colon) return { name: colon[1].trim(), phone: colon[2].trim() };
  return { name: raw, phone: null };
}

function darkGlowStyle(): ViewStyle {
  if (Platform.OS !== "web") return {};
  return {
    backgroundImage:
      "radial-gradient(circle at 96% 8%, rgba(255,138,91,0.34) 0%, rgba(6,35,31,0) 58%), linear-gradient(160deg, #092F29 0%, #06231F 72%)",
  } as unknown as ViewStyle;
}

export default function EmergencyScreen() {
  const { currentResult } = useAppState();
  const config = useConfig();
  const profile = useProfile();
  const { colors, isDark } = useTheme();
  const t = useT();
  const [scenario, setScenario] = useState<EmergencyScenario | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  const scanKind = currentResult?.kind ?? "link";
  const risk = currentResult?.risk ?? "high_risk";
  const checklist = scenario ? getScenarioChecklist(scenario) : getEmergencyChecklist(scanKind);
  const completedCount = checklist.filter((step) => Boolean(completedSteps[step])).length;
  const toggleStep = (step: TranslationKey) =>
    setCompletedSteps((prev) => ({ ...prev, [step]: !prev[step] }));
  const actions = getEmergencyActions(scenario ? "high_risk" : risk, scanKind, {
    ...config,
    emergencyContacts: [],
  });
  const bankLines = getBankFraudLines(config.country);
  const savedBankHref = toTelHref(profile.bankPhone);
  const savedTrustedHref = toTelHref(profile.trustedContactPhone);

  const primaryPhoneAction = actions.find((a) => a.kind === "phone");
  const primaryHeroHref = savedBankHref ?? primaryPhoneAction?.href ?? null;
  const primaryHeroLabel = savedBankHref
    ? t("emergency.personalCard.callBank", {
        bank: profile.bankName.trim() || t("emergency.personalCard.defaultBank"),
        phone: profile.bankPhone.trim(),
      })
    : primaryPhoneAction
      ? t(primaryPhoneAction.label as TranslationKey)
      : t("emergency.personalCard.setup");

  const secondaryOfficialActions = actions.filter((a) => a.id !== primaryPhoneAction?.id || Boolean(savedBankHref));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar
          rightLabel={t("emergency.personalCard.edit")}
          onRightLabel={() => router.navigate("/profiel")}
        />

        {/* Warm Coral Emergency Hero Card */}
        <View style={[styles.coralHero, { backgroundColor: colors.coral }]}>
          <Text style={[styles.coralEyebrow, { color: colors.coralSubtle }]}>
            {t("emergency.eyebrow")}
          </Text>
          <Text style={[styles.coralTitle, { color: colors.onCoral }]}>
            {t("emergency.title")}
          </Text>
          <Text style={[styles.coralDesc, { color: colors.coralSubtle }]}>
            {currentResult
              ? t("emergency.description.withResult", {
                  scanKind:
                    scanKind === "phone"
                      ? t("common.scanKind.phone")
                      : t(`common.scanKind.${scanKind}`),
                  risk: getRiskLabel(risk).toLowerCase(),
                })
              : t("emergency.description.noResult")}
          </Text>

          <Pressable
            onPress={() => {
              if (primaryHeroHref) {
                void Linking.openURL(primaryHeroHref).catch(() => {});
              } else {
                router.navigate("/profiel");
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={primaryHeroLabel}
            style={({ pressed }) => [
              styles.heroCallBtn,
              { backgroundColor: colors.pineDark },
              pressed && { opacity: opacity.pressed },
            ]}
          >
            <Icon name={primaryHeroHref ? "call" : "add-circle-outline"} size="sm" color={colors.white} />
            <Text style={[styles.heroCallText, { color: colors.white }]} numberOfLines={1}>
              {primaryHeroLabel}
            </Text>
          </Pressable>

          {savedTrustedHref ? (
            <Pressable
              onPress={() => void Linking.openURL(savedTrustedHref).catch(() => {})}
              accessibilityRole="button"
              style={({ pressed }) => [styles.heroSecondaryBtn, pressed && { opacity: opacity.pressed }]}
            >
              <Icon name="call-outline" size="sm" color={colors.onCoral} />
              <Text style={[styles.heroSecondaryText, { color: colors.onCoral }]} numberOfLines={1}>
                {t("emergency.personalCard.callTrusted", {
                  name: profile.trustedContactName.trim() || t("emergency.personalCard.defaultTrusted"),
                  phone: profile.trustedContactPhone.trim(),
                })}
              </Text>
            </Pressable>
          ) : !savedBankHref ? (
            <Pressable
              onPress={() => router.navigate("/profiel")}
              accessibilityRole="button"
              style={({ pressed }) => [styles.setupLinkWrap, pressed && { opacity: opacity.pressed }]}
            >
              <Text style={[styles.setupLink, { color: colors.onCoral }]}>
                {t("emergency.personalCard.setup")}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Scenario Horizontal Strip */}
        <FilterStrip>
          {EMERGENCY_SCENARIOS.map((item) => (
            <Chip
              key={item.id}
              size="sm"
              label={t(item.labelKey)}
              variant={scenario === item.id ? "active" : "default"}
              onPress={() => setScenario((prev) => (prev === item.id ? null : item.id))}
            />
          ))}
        </FilterStrip>

        {/* Deep Pine Glowing Checklist Card */}
        <View
          style={[
            styles.darkChecklist,
            {
              backgroundColor: colors.pineDark,
              borderWidth: isDark ? 1 : 0,
              borderColor: colors.borderSoft,
            },
            darkGlowStyle(),
          ]}
        >
          <View style={styles.darkHeaderRow}>
            <Text style={[styles.darkHeading, { color: colors.white }]}>
              {t("emergency.checklist.title")}
            </Text>
            <Text style={[styles.darkProgress, { color: colors.mint }]}>
              {completedCount}/{checklist.length}
            </Text>
          </View>
          {checklist.map((step, index) => {
            const isDone = Boolean(completedSteps[step]);
            const stepLabel = t(step);
            return (
              <View key={step}>
                {index > 0 ? <View style={[styles.darkHairline, { backgroundColor: colors.pineHairline }]} /> : null}
                <Pressable
                  onPress={() => toggleStep(step)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  aria-checked={isDone}
                  accessibilityLabel={stepLabel}
                  style={({ pressed }) => [styles.darkStepRow, pressed && { opacity: opacity.pressed }]}
                >
                  <View
                    style={[
                      styles.darkStepBadge,
                      {
                        borderColor: colors.mint,
                        backgroundColor: isDone ? colors.mint : "transparent",
                      },
                    ]}
                  >
                    {isDone ? (
                      <Icon name="checkmark" size="sm" color={colors.pineDark} />
                    ) : (
                      <Text style={[styles.darkStepNum, { color: colors.mint }]}>
                        0{index + 1}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.darkStepText,
                      { color: colors.onPineDark },
                      isDone && styles.darkStepTextDone,
                    ]}
                  >
                    {stepLabel}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Bank Fraud Lines — Unified Hairline Sheet */}
        {bankLines.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.textSoft }]}>
              {t("emergency.bank.title")}
            </Text>
            <View
              style={[
                styles.sheet,
                { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft },
              ]}
            >
              {bankLines.map((bank, idx) => {
                const parsed = splitLabelAndPhone(t(bank.label as TranslationKey));
                return (
                  <View key={bank.id}>
                    {idx > 0 ? <View style={[styles.hairline, { backgroundColor: colors.hairline }]} /> : null}
                    <Pressable
                      onPress={() => void Linking.openURL(bank.href).catch(() => {})}
                      accessibilityRole="button"
                      accessibilityLabel={t(bank.label as TranslationKey)}
                      style={({ pressed }) => [styles.bankRow, pressed && { opacity: opacity.pressed }]}
                    >
                      <Text style={[styles.bankName, { color: colors.text }]}>{parsed.name}</Text>
                      <Text style={[styles.bankPhone, { color: colors.jade }]}>
                        {parsed.phone ?? ""}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
              <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />
              <Pressable
                onPress={() => router.push("/directory" as Href)}
                accessibilityRole="button"
                accessibilityLabel={t("directory.cta.title")}
                style={({ pressed }) => [styles.officialRow, pressed && { opacity: opacity.pressed }]}
              >
                <Icon name="search-outline" size="md" color={colors.jade} />
                <Text style={[styles.officialText, { color: colors.text }]}>
                  {t("directory.cta.title")}
                </Text>
                <Icon name="chevron-forward" size="sm" color={colors.textMuted} />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.section}>
            <View
              style={[
                styles.sheet,
                { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft },
              ]}
            >
              <Pressable
                onPress={() => router.push("/directory" as Href)}
                accessibilityRole="button"
                accessibilityLabel={t("directory.cta.title")}
                style={({ pressed }) => [styles.officialRow, pressed && { opacity: opacity.pressed }]}
              >
                <Icon name="search-outline" size="md" color={colors.jade} />
                <Text style={[styles.officialText, { color: colors.text }]}>
                  {t("directory.cta.title")}
                </Text>
                <Icon name="chevron-forward" size="sm" color={colors.textMuted} />
              </Pressable>
            </View>
          </View>
        )}

        {/* Official Channels — Unified Hairline Sheet */}
        {secondaryOfficialActions.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.textSoft }]}>
              {t("emergency.official.title")}
            </Text>
            <View
              style={[
                styles.sheet,
                { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft },
              ]}
            >
              {secondaryOfficialActions.map((action, idx) => (
                <View key={action.id}>
                  {idx > 0 ? <View style={[styles.hairline, { backgroundColor: colors.hairline }]} /> : null}
                  <Pressable
                    onPress={() => void Linking.openURL(action.href).catch(() => {})}
                    accessibilityRole="button"
                    accessibilityLabel={t(action.label as TranslationKey)}
                    style={({ pressed }) => [styles.officialRow, pressed && { opacity: opacity.pressed }]}
                  >
                    <Icon
                      name={
                        action.kind === "phone"
                          ? "call-outline"
                          : action.href.startsWith("mailto:")
                            ? "mail-outline"
                            : "open-outline"
                      }
                      size="md"
                      color={colors.jade}
                    />
                    <Text style={[styles.officialText, { color: colors.text }]}>
                      {t(action.label as TranslationKey)}
                    </Text>
                    <Icon name="chevron-forward" size="sm" color={colors.textMuted} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Latest alerts & news */}
        <LatestAlertsSection />

        {/* Prevention Shortcuts */}
        <View style={styles.prevRow}>
          <Pressable
            onPress={() => router.push("/family-safety")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.prevPill,
              { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft },
              pressed && { opacity: opacity.pressed },
            ]}
          >
            <Icon name="people-outline" size="sm" color={colors.jade} />
            <Text style={[styles.prevPillText, { color: colors.text }]}>
              {t("emergency.prevention.familySafety")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/quiz")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.prevPill,
              { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft },
              pressed && { opacity: opacity.pressed },
            ]}
          >
            <Icon name="school-outline" size="sm" color={colors.jade} />
            <Text style={[styles.prevPillText, { color: colors.text }]}>
              {t("emergency.prevention.quiz")}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: 14,
  },
  coralHero: {
    borderRadius: radii.xl,
    padding: 18,
    gap: 8,
  },
  coralEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11.5,
    lineHeight: 16,
  },
  coralTitle: {
    fontFamily: "PublicSans_600SemiBold",
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.6,
  },
  coralDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18.5,
  },
  heroCallBtn: {
    borderRadius: radii.pill,
    paddingVertical: 13,
    paddingHorizontal: 16,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  heroCallText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13.5,
    lineHeight: 18,
    flexShrink: 1,
  },
  heroSecondaryBtn: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(6,35,31,0.34)",
    paddingVertical: 10,
    paddingHorizontal: 14,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  heroSecondaryText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    flexShrink: 1,
  },
  setupLinkWrap: {
    alignSelf: "center",
    paddingVertical: 4,
  },
  setupLink: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
    textDecorationLine: "underline",
  },
  darkChecklist: {
    borderRadius: 22,
    padding: 16,
    gap: 2,
    overflow: "hidden",
  },
  darkHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },
  darkHeading: {
    flex: 1,
    fontFamily: "PublicSans_600SemiBold",
    fontSize: 14.5,
    lineHeight: 20,
  },
  darkProgress: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
    lineHeight: 16,
  },
  darkHairline: {
    height: 1,
  },
  darkStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 10,
    gap: 11,
  },
  darkStepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  darkStepNum: {
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 12,
    lineHeight: 14,
  },
  darkStepText: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18.5,
    paddingTop: 3,
  },
  darkStepTextDone: {
    opacity: 0.65,
    textDecorationLine: "line-through",
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
    lineHeight: 17,
  },
  sheet: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  hairline: {
    height: 1,
    marginLeft: 14,
  },
  bankRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 48,
  },
  bankName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13.5,
    lineHeight: 18,
  },
  bankPhone: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 18,
  },
  officialRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 48,
    gap: 12,
  },
  officialText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 13.5,
    lineHeight: 18,
  },
  prevRow: {
    flexDirection: "row",
    gap: 10,
  },
  prevPill: {
    flex: 1,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  prevPillText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
    lineHeight: 16,
  },
});

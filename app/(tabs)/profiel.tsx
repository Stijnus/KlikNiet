import { useEffect, useRef, useState } from "react";
import { Animated, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import Constants from "expo-constants";

import { Button } from "../../src/components/Button";
import { Chip } from "../../src/components/Chip";
import { Icon } from "../../src/components/Icon";
import { SegmentedControl } from "../../src/components/SegmentedControl";
import { TopBar } from "../../src/components/TopBar";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Display, Label, Meta, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { iconContainers, layout, motion, opacity, radii, spacing, typography } from "../../src/theme/tokens";
import { useT } from "../../src/i18n/index";
import type { TranslationKey } from "../../src/i18n/types";
import { countryCodes, getCountryProfile } from "../../src/domain/country";
import { getBankFraudLines } from "../../src/repositories/emergency";
import { useConfig, useUpdateConfig } from "../../src/state/ConfigContext";
import { useProfile, useUpdateProfile } from "../../src/state/ProfileContext";
import { getInitials } from "../../src/utils/profile-helpers";
import { useReducedMotion } from "../../src/utils/reduced-motion";

type ChangelogEntry = {
  version: string;
  dateKey: TranslationKey;
  changeKeys: TranslationKey[];
};

const CHANGELOG: ChangelogEntry[] = [
  {
    version: "1.0.0",
    dateKey: "profile.changelog.v100.date",
    changeKeys: [
      "profile.changelog.v100.c1",
      "profile.changelog.v100.c2",
      "profile.changelog.v100.c3",
      "profile.changelog.v100.c4",
      "profile.changelog.v100.c5",
      "profile.changelog.v100.c6",
    ],
  },
  {
    version: "0.9.0",
    dateKey: "profile.changelog.v090.date",
    changeKeys: [
      "profile.changelog.v090.c1",
      "profile.changelog.v090.c2",
      "profile.changelog.v090.c3",
      "profile.changelog.v090.c4",
    ],
  },
  {
    version: "0.8.0",
    dateKey: "profile.changelog.v080.date",
    changeKeys: [
      "profile.changelog.v080.c1",
      "profile.changelog.v080.c2",
      "profile.changelog.v080.c3",
      "profile.changelog.v080.c4",
    ],
  },
];

const APP_VERSION = String(Constants.expoConfig?.version ?? "1.0.0");

function ChangelogRow({ entry }: { entry: ChangelogEntry }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const isCurrent = entry.version === APP_VERSION;

  const toggle = () => {
    Animated.timing(rotation, {
      toValue: open ? 0 : 1,
      duration: reducedMotion ? 0 : motion.base,
      useNativeDriver: Platform.OS !== "web",
    }).start();
    setOpen(!open);
  };

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={t("profile.changelog.versionA11y", { version: entry.version })}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}
    >
      <Surface tone="default" variant="panel" gap="sm">
        <Row gap="sm" justify="space-between" align="center">
          <Row gap="sm" flex={1} align="center">
            <Box
              background={isCurrent ? colors.mint : colors.surfaceQuiet}
              radius="pill"
              width={iconContainers.md}
              height={iconContainers.md}
              align="center"
              justify="center"
            >
              <Icon
                name={isCurrent ? "sparkles" : "time-outline"}
                size="md"
                color={isCurrent ? colors.onMint : colors.textSoft}
              />
            </Box>
            <Stack flex={1} gap={2}>
              <Row gap="xs" align="center">
                <Title>v{entry.version}</Title>
                {isCurrent ? (
                  <Box background={colors.primaryContainer} radius="pill" paddingX="xs" paddingY={2}>
                    <Meta color={colors.primary}>{t("profile.changelog.current")}</Meta>
                  </Box>
                ) : null}
              </Row>
              <Body color={colors.textSoft}>{t(entry.dateKey)}</Body>
            </Stack>
          </Row>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Icon name="chevron-down" size="md" color={colors.textSoft} />
          </Animated.View>
        </Row>
        {open ? (
          <Stack gap="xs" style={styles.changeList}>
            {entry.changeKeys.map((key) => (
              <Row key={key} gap="sm" align="flex-start">
                <Icon name="checkmark-outline" size="sm" color={colors.textMuted} />
                <Body color={colors.textSoft} style={styles.changeText}>{t(key)}</Body>
              </Row>
            ))}
          </Stack>
        ) : null}
      </Surface>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const colors = useThemeColors();
  const config = useConfig();
  const updateConfig = useUpdateConfig();
  const profile = useProfile();
  const updateProfile = useUpdateProfile();
  const t = useT();

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [bankName, setBankName] = useState(profile.bankName);
  const [bankPhone, setBankPhone] = useState(profile.bankPhone);
  const [trustedContactName, setTrustedContactName] = useState(profile.trustedContactName);
  const [trustedContactPhone, setTrustedContactPhone] = useState(profile.trustedContactPhone);
  const [familyCodeword, setFamilyCodeword] = useState(profile.familyCodeword);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarDeniedPermanently, setAvatarDeniedPermanently] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email);
    setPhone(profile.phone);
    setBankName(profile.bankName);
    setBankPhone(profile.bankPhone);
    setTrustedContactName(profile.trustedContactName);
    setTrustedContactPhone(profile.trustedContactPhone);
    setFamilyCodeword(profile.familyCodeword);
  }, [
    profile.name,
    profile.email,
    profile.phone,
    profile.bankName,
    profile.bankPhone,
    profile.trustedContactName,
    profile.trustedContactPhone,
    profile.familyCodeword,
  ]);

  async function pickAvatar() {
    setAvatarError(null);
    setAvatarDeniedPermanently(false);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setAvatarError(
          permission.canAskAgain ? t("error.library.permission") : t("error.library.denied"),
        );
        if (!permission.canAskAgain) {
          setAvatarDeniedPermanently(true);
        }
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        await updateProfile({ avatarUri: result.assets[0].uri });
      }
    } catch {
      setAvatarError(t("error.library.permission"));
    }
  }

  const initials = getInitials(name);
  const countryOptions = countryCodes.map((country) => ({
    value: country,
    label: t(getCountryProfile(country).labelKey),
  }));
  const bankPresets = getBankFraudLines(config.country).map((bank) => {
    const label = t(bank.label as TranslationKey);
    const separatorIdx = label.indexOf(":");
    const parsedName = separatorIdx >= 0 ? label.slice(0, separatorIdx).trim() : label;
    const parsedPhone = separatorIdx >= 0 ? label.slice(separatorIdx + 1).trim() : bank.href.replace(/^tel:/i, "");
    return {
      id: bank.id,
      name: parsedName,
      phone: parsedPhone,
    };
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <TopBar
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.navigate("/");
            }
          }}
        />

        {/* Avatar + name */}
        <Stack align="center" gap="md" style={styles.header}>
          <Pressable
            onPress={() => { void pickAvatar(); }}
            accessibilityRole="button"
            accessibilityLabel={t("profile.photoA11y")}
            style={({ pressed }) => pressed && { opacity: opacity.pressed }}
          >
            <Stack align="center" gap="xs">
              <Box
                background={colors.surfaceContainerHighest}
                radius="pill"
                width={96}
                height={96}
                align="center"
                justify="center"
              >
                {profile.avatarUri ? (
                  <Image source={{ uri: profile.avatarUri }} style={styles.avatar} />
                ) : initials ? (
                  <Display color={colors.textSoft}>{initials}</Display>
                ) : (
                  <Icon name="person" size="display" color={colors.textSoft} />
                )}
              </Box>
              <Body color={colors.textMuted} style={styles.changePhotoHint}>
                {profile.avatarUri ? t("profile.changePhoto") : t("profile.addPhoto")}
              </Body>
            </Stack>
          </Pressable>

          {avatarError ? <Meta color={colors.danger} align="center">{avatarError}</Meta> : null}
          {avatarDeniedPermanently ? (
            <Button
              variant="secondary"
              size="sm"
              icon="settings-outline"
              onPress={() => void Linking.openSettings().catch(() => {})}
              accessibilityLabel={t("screenshotCheck.openSettingsA11y")}
            >
              {t("screenshotCheck.openSettings")}
            </Button>
          ) : null}

          {name ? (
            <Display>{name}</Display>
          ) : null}
        </Stack>

        {/* Local protection */}
        <Stack gap="xs">
          <Label color={colors.textSoft}>{t("profile.localProtection")}</Label>
          <Surface tone="default" variant="panel" padding="md" gap="md">
            <Row gap="sm" align="center">
              <Box
                background={colors.surfaceQuiet}
                radius="pill"
                width={iconContainers.md}
                height={iconContainers.md}
                align="center"
                justify="center"
              >
                <Icon name="flag-outline" size="md" color={colors.jade} />
              </Box>
              <Stack flex={1} gap={2}>
                <Title>{t("settings.country.label")}</Title>
                <Body color={colors.textSoft}>{t("settings.country.subtitle")}</Body>
              </Stack>
            </Row>
            <SegmentedControl
              options={countryOptions}
              value={config.country}
              onChange={(country) => { void updateConfig({ country }); }}
              accessibilityLabel={t("settings.country.label")}
            />
          </Surface>
        </Stack>

        {/* Personal details — unified hairline sheet */}
        <Stack gap="xs">
          <Label color={colors.textSoft}>{t("profile.account")}</Label>
          <View style={[styles.sheet, { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft }]}>
            <View style={styles.fieldRow}>
              <Box
                background={colors.surfaceQuiet}
                radius="pill"
                width={iconContainers.md}
                height={iconContainers.md}
                align="center"
                justify="center"
              >
                <Icon name="person-outline" size="md" color={colors.jade} />
              </Box>
              <Stack flex={1} gap={2}>
                <Meta color={colors.textSoft}>{t("profile.fieldName")}</Meta>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  onBlur={() => { void updateProfile({ name }); }}
                  placeholder={t("profile.fieldNamePlaceholder")}
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel={t("profile.fieldName")}
                  autoCapitalize="words"
                  style={[typography.body, styles.input, { color: colors.text }]}
                />
              </Stack>
            </View>

            <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />

            <View style={styles.fieldRow}>
              <Box
                background={colors.surfaceQuiet}
                radius="pill"
                width={iconContainers.md}
                height={iconContainers.md}
                align="center"
                justify="center"
              >
                <Icon name="mail-outline" size="md" color={colors.jade} />
              </Box>
              <Stack flex={1} gap={2}>
                <Meta color={colors.textSoft}>{t("profile.fieldEmail")}</Meta>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  onBlur={() => { void updateProfile({ email }); }}
                  placeholder={t("profile.fieldEmailPlaceholder")}
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel={t("profile.fieldEmail")}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[typography.body, styles.input, { color: colors.text }]}
                />
              </Stack>
            </View>

            <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />

            <View style={styles.fieldRow}>
              <Box
                background={colors.surfaceQuiet}
                radius="pill"
                width={iconContainers.md}
                height={iconContainers.md}
                align="center"
                justify="center"
              >
                <Icon name="call-outline" size="md" color={colors.jade} />
              </Box>
              <Stack flex={1} gap={2}>
                <Meta color={colors.textSoft}>{t("profile.fieldPhone")}</Meta>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  onBlur={() => { void updateProfile({ phone }); }}
                  placeholder={t("profile.fieldPhonePlaceholder")}
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel={t("profile.fieldPhone")}
                  keyboardType="phone-pad"
                  style={[typography.body, styles.input, { color: colors.text }]}
                />
              </Stack>
            </View>
          </View>
        </Stack>

        {/* Personal offline emergency card */}
        <Stack gap="xs">
          <Label color={colors.textSoft}>{t("profile.emergencyCard.title")}</Label>
          <Meta color={colors.textSoft}>{t("profile.emergencyCard.privacyNote")}</Meta>
          <Stack gap="sm">
            {bankPresets.length > 0 ? (
              <Surface tone="muted" variant="panel" padding="md" gap="sm">
                <Meta color={colors.textSoft}>{t("profile.emergencyCard.quickFill")}</Meta>
                <Row gap="xs" wrap="wrap">
                  {bankPresets.map((preset) => (
                    <Chip
                      key={preset.id}
                      size="sm"
                      label={preset.name}
                      variant={bankName === preset.name && bankPhone === preset.phone ? "active" : "default"}
                      onPress={() => {
                        setBankName(preset.name);
                        setBankPhone(preset.phone);
                        void updateProfile({ bankName: preset.name, bankPhone: preset.phone });
                      }}
                    />
                  ))}
                </Row>
              </Surface>
            ) : null}

            <View style={[styles.sheet, { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft }]}>
              <View style={styles.fieldRow}>
                <Box
                  background={colors.surfaceQuiet}
                  radius="pill"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="shield-outline" size="md" color={colors.jade} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Meta color={colors.textSoft}>{t("profile.emergencyCard.bankName")}</Meta>
                  <TextInput
                    value={bankName}
                    onChangeText={setBankName}
                    onBlur={() => { void updateProfile({ bankName }); }}
                    placeholder={t("profile.emergencyCard.bankNamePlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={t("profile.emergencyCard.bankName")}
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </View>

              <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />

              <View style={styles.fieldRow}>
                <Box
                  background={colors.surfaceQuiet}
                  radius="pill"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="call-outline" size="md" color={colors.jade} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Meta color={colors.textSoft}>{t("profile.emergencyCard.bankPhone")}</Meta>
                  <TextInput
                    value={bankPhone}
                    onChangeText={setBankPhone}
                    onBlur={() => { void updateProfile({ bankPhone }); }}
                    placeholder={t("profile.emergencyCard.bankPhonePlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={t("profile.emergencyCard.bankPhone")}
                    keyboardType="phone-pad"
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </View>

              <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />

              <View style={styles.fieldRow}>
                <Box
                  background={colors.surfaceQuiet}
                  radius="pill"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="people-outline" size="md" color={colors.jade} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Meta color={colors.textSoft}>{t("profile.emergencyCard.trustedName")}</Meta>
                  <TextInput
                    value={trustedContactName}
                    onChangeText={setTrustedContactName}
                    onBlur={() => { void updateProfile({ trustedContactName }); }}
                    placeholder={t("profile.emergencyCard.trustedNamePlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={t("profile.emergencyCard.trustedName")}
                    autoCapitalize="words"
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </View>

              <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />

              <View style={styles.fieldRow}>
                <Box
                  background={colors.surfaceQuiet}
                  radius="pill"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="call-outline" size="md" color={colors.jade} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Meta color={colors.textSoft}>{t("profile.emergencyCard.trustedPhone")}</Meta>
                  <TextInput
                    value={trustedContactPhone}
                    onChangeText={setTrustedContactPhone}
                    onBlur={() => { void updateProfile({ trustedContactPhone }); }}
                    placeholder={t("profile.emergencyCard.trustedPhonePlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={t("profile.emergencyCard.trustedPhone")}
                    keyboardType="phone-pad"
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </View>

              <View style={[styles.hairline, { backgroundColor: colors.hairline }]} />

              <View style={styles.fieldRow}>
                <Box
                  background={colors.surfaceQuiet}
                  radius="pill"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="lock-closed-outline" size="md" color={colors.jade} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Meta color={colors.textSoft}>{t("profile.emergencyCard.codeword")}</Meta>
                  <TextInput
                    value={familyCodeword}
                    onChangeText={setFamilyCodeword}
                    onBlur={() => { void updateProfile({ familyCodeword }); }}
                    placeholder={t("profile.emergencyCard.codewordPlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={t("profile.emergencyCard.codeword")}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </View>
            </View>
          </Stack>
        </Stack>

        {/* Version history */}
        <Stack gap="xs">
          <Label color={colors.textSoft}>{t("profile.versionHistory")}</Label>
          <Stack gap="sm">
            {CHANGELOG.map((entry) => (
              <ChangelogRow key={entry.version} entry={entry} />
            ))}
          </Stack>
        </Stack>

        {/* Footer */}
        <Surface tone="muted" variant="panel" padding="md">
          <Stack gap={2} align="center">
            <Meta color={colors.textMuted}>{t("profile.footer.version", { version: APP_VERSION })}</Meta>
            <Meta color={colors.textMuted}>{t("profile.footer.tagline")}</Meta>
          </Stack>
        </Surface>
        </ScrollView>
      </KeyboardAvoidingView>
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
    gap: spacing.md,
  },
  header: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: radii.pill,
  },
  changePhotoHint: {
    fontSize: 12,
  },
  sheet: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  hairline: {
    height: 1,
    marginLeft: 62,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  input: {
    padding: 0,
    margin: 0,
  },
  changeList: {
    paddingTop: spacing.xs,
  },
  changeText: {
    flex: 1,
  },
});

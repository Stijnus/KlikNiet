import { useEffect, useRef, useState } from "react";
import { Animated, Image, Pressable, ScrollView, StyleSheet, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import Constants from "expo-constants";

import { Icon } from "../../src/components/Icon";
import { SegmentedControl } from "../../src/components/SegmentedControl";
import { TopBar } from "../../src/components/TopBar";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Display, Headline, Label, Meta, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { iconContainers, layout, motion, opacity, radii, spacing, typography } from "../../src/theme/tokens";
import { useT } from "../../src/i18n/index";
import { countryCodes, getCountryProfile } from "../../src/domain/country";
import { useConfig, useUpdateConfig } from "../../src/state/ConfigContext";
import { useProfile, useUpdateProfile } from "../../src/state/ProfileContext";
import { getInitials } from "../../src/utils/profile-helpers";

type ChangelogEntry = {
  version: string;
  date: string;
  changes: string[];
};

const CHANGELOG: ChangelogEntry[] = [
  {
    version: "1.0.0",
    date: "Mei 2026",
    changes: [
      "Officiële eerste release",
      "Link-, QR-, bericht-, screenshot- en e-mailheader checks",
      "Lokale scangeschiedenis (max. 50 scans)",
      "Donker thema en taalinstelling (NL, FR, EN, DE)",
      "Profiel met naam, e-mail en profielfoto",
      "Noodstappen en officiële Belgische hulplinks",
    ],
  },
  {
    version: "0.9.0",
    date: "April 2026",
    changes: [
      "E-mailheader analyse toegevoegd (SPF, DKIM, DMARC)",
      "FAQ sectie met veelgestelde vragen",
      "Verbeterde risicoberekening met domeinleeftijd",
      "Haptische feedback bij risicowaarschuwingen",
    ],
  },
  {
    version: "0.8.0",
    date: "Maart 2026",
    changes: [
      "Eerste bèta met link- en nummerchecks",
      "QR-code analyse toegevoegd",
      "Berichtanalyse voor SMS en WhatsApp",
      "Schermafbeelding checklist",
    ],
  },
];

const APP_VERSION = String(Constants.expoConfig?.version ?? "1.0.0");

function ChangelogRow({ entry }: { entry: ChangelogEntry }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;
  const colors = useThemeColors();
  const isCurrent = entry.version === APP_VERSION;

  const toggle = () => {
    Animated.timing(rotation, {
      toValue: open ? 0 : 1,
      duration: motion.base,
      useNativeDriver: true,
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
      accessibilityLabel={`Versie ${entry.version}`}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}
    >
      <Surface tone="default" variant="panel" gap="sm">
        <Row gap="sm" justify="space-between" align="center">
          <Row gap="sm" flex={1} align="center">
            <Box
              background={isCurrent ? colors.primary : colors.surfaceContainerHighest}
              radius="xs"
              width={iconContainers.md}
              height={iconContainers.md}
              align="center"
              justify="center"
            >
              <Icon
                name={isCurrent ? "sparkles" : "time-outline"}
                size="md"
                color={isCurrent ? colors.textInverse : colors.textSoft}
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
              <Body color={colors.textSoft}>{entry.date}</Body>
            </Stack>
          </Row>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Icon name="chevron-down" size="md" color={colors.textSoft} />
          </Animated.View>
        </Row>
        {open ? (
          <Stack gap="xs" style={styles.changeList}>
            {entry.changes.map((change, i) => (
              <Row key={i} gap="sm" align="flex-start">
                <Icon name="checkmark-outline" size="sm" color={colors.textMuted} />
                <Body color={colors.textSoft} style={styles.changeText}>{change}</Body>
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

  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email);
    setPhone(profile.phone);
  }, [profile.name, profile.email, profile.phone]);

  async function pickAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      void updateProfile({ avatarUri: result.assets[0].uri });
    }
  }

  const initials = getInitials(name);
  const countryOptions = countryCodes.map((country) => ({
    value: country,
    label: t(getCountryProfile(country).labelKey),
  }));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar />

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

          {name ? (
            <Stack align="center" gap={4}>
              <Display>{name}</Display>
              <Box background={colors.surfaceContainerLow} radius="pill" paddingX="md" paddingY="xs">
                <Row gap="xs" align="center">
                  <Icon name="checkmark-circle-outline" size="sm" color={colors.secondary} />
                  <Label color={colors.secondary}>{t("profile.conciergeBadge")}</Label>
                </Row>
              </Box>
            </Stack>
          ) : null}
        </Stack>

        {/* Local protection */}
        <Stack gap="sm">
          <Headline>{t("profile.localProtection")}</Headline>
          <Surface tone="default" variant="panel" padding="md" gap="md">
            <Row gap="sm" align="center">
              <Box
                background={colors.primary}
                radius="xs"
                width={iconContainers.md}
                height={iconContainers.md}
                align="center"
                justify="center"
              >
                <Icon name="flag-outline" size="md" color={colors.textInverse} />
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

        {/* Personal details */}
        <Stack gap="sm">
          <Headline>{t("profile.account")}</Headline>
          <Stack gap="sm">
            <Surface tone="default" variant="panel" padding="md">
              <Row gap="sm" align="center">
                <Box
                  background={colors.primary}
                  radius="xs"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="person-outline" size="md" color={colors.textInverse} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Title>{t("profile.fieldName")}</Title>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    onBlur={() => { void updateProfile({ name }); }}
                    placeholder={t("profile.fieldNamePlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="words"
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </Row>
            </Surface>

            <Surface tone="default" variant="panel" padding="md">
              <Row gap="sm" align="center">
                <Box
                  background={colors.primary}
                  radius="xs"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="mail-outline" size="md" color={colors.textInverse} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Title>{t("profile.fieldEmail")}</Title>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    onBlur={() => { void updateProfile({ email }); }}
                    placeholder={t("profile.fieldEmailPlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </Row>
            </Surface>

            <Surface tone="default" variant="panel" padding="md">
              <Row gap="sm" align="center">
                <Box
                  background={colors.primary}
                  radius="xs"
                  width={iconContainers.md}
                  height={iconContainers.md}
                  align="center"
                  justify="center"
                >
                  <Icon name="call-outline" size="md" color={colors.textInverse} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Title>{t("profile.fieldPhone")}</Title>
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    onBlur={() => { void updateProfile({ phone }); }}
                    placeholder={t("profile.fieldPhonePlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    keyboardType="phone-pad"
                    style={[typography.body, styles.input, { color: colors.text }]}
                  />
                </Stack>
              </Row>
            </Surface>
          </Stack>
        </Stack>

        {/* Version history */}
        <Stack gap="sm">
          <Headline>{t("profile.versionHistory")}</Headline>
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
    paddingBottom: layout.tabBarHeight + spacing.xxxl,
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

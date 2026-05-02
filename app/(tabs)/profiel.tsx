import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";

import { Icon } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Display, Label, Meta } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { layout, opacity, radii, spacing, typography } from "../../src/theme/tokens";
import { t } from "../../src/i18n/index";
import { useProfile, useUpdateProfile } from "../../src/state/ProfileContext";
import { getInitials } from "../../src/utils/profile-helpers";

export default function ProfileScreen() {
  const colors = useThemeColors();
  const profile = useProfile();
  const updateProfile = useUpdateProfile();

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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar />

        <Stack align="center" gap="md" style={styles.header}>
          <Pressable
            onPress={() => { void pickAvatar(); }}
            accessibilityRole="button"
            accessibilityLabel="Profielfoto wijzigen"
            style={({ pressed }) => pressed && { opacity: opacity.pressed }}
          >
            <Box
              background={colors.surfaceContainerHighest}
              radius="pill"
              width={128}
              height={128}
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

        <Surface tone="muted" variant="panel" padding="md">
          <Stack gap="md">
            <Row justify="space-between" align="center">
              <Meta color={colors.textMuted}>{t("profile.fieldName")}</Meta>
              <TextInput
                value={name}
                onChangeText={setName}
                onBlur={() => { void updateProfile({ name }); }}
                placeholder={t("profile.fieldNamePlaceholder")}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="words"
                style={[typography.body, styles.input, { color: colors.text }]}
              />
            </Row>
            <Row justify="space-between" align="center">
              <Meta color={colors.textMuted}>{t("profile.fieldEmail")}</Meta>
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
            </Row>
            <Row justify="space-between" align="center">
              <Meta color={colors.textMuted}>{t("profile.fieldPhone")}</Meta>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                onBlur={() => { void updateProfile({ phone }); }}
                placeholder={t("profile.fieldPhonePlaceholder")}
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                style={[typography.body, styles.input, { color: colors.text }]}
              />
            </Row>
          </Stack>
        </Surface>

        <Surface tone="muted" variant="panel" padding="md">
          <Stack gap={2} align="center">
            <Meta color={colors.textMuted}>KlikNiet versie 1.0.0</Meta>
            <Meta color={colors.textMuted}>Bescherm jezelf. Bescherm anderen.</Meta>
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
    paddingBottom: spacing.lg,
  },
  avatar: {
    width: 128,
    height: 128,
    borderRadius: radii.pill,
  },
  input: {
    flex: 1,
    textAlign: "right",
    minHeight: 24,
  },
});

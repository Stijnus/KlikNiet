# Profile Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the static profile screen with a real editable profile — name, email, phone, and camera-roll avatar — persisted locally on device.

**Architecture:** A new `ProfileContext` (mirrors `ConfigContext` exactly) provides `useProfile` / `useUpdateProfile` hooks backed by a `LocalProfileRepository` writing to AsyncStorage key `@klikniet/profile`. The profile screen uses local controlled state per field and saves to the context on `onBlur`.

**Tech Stack:** React Native, Expo Router, `expo-image-picker`, `@react-native-async-storage/async-storage`, TypeScript strict mode, `node:test` for unit tests.

---

### Task 1: Domain type, `getInitials` helper, and unit test

**Files:**
- Create: `src/domain/profile.ts`
- Create: `src/utils/profile-helpers.ts`
- Create: `src/utils/profile-helpers.test.ts`
- Modify: `package.json` (add test file to `test` script)

- [ ] **Step 1: Add test file to `package.json` test script**

Open `package.json`. Change:
```json
"test": "tsx --test src/services/analysis.test.ts src/state/app-state.test.ts src/i18n/i18n.test.ts"
```
To:
```json
"test": "tsx --test src/services/analysis.test.ts src/state/app-state.test.ts src/i18n/i18n.test.ts src/utils/profile-helpers.test.ts"
```

- [ ] **Step 2: Write the failing test**

Create `src/utils/profile-helpers.test.ts`:
```ts
import test from "node:test";
import assert from "node:assert/strict";
import { getInitials } from "./profile-helpers";

test("getInitials: two words produces two uppercase letters", () => {
  assert.equal(getInitials("Jan Peeters"), "JP");
});

test("getInitials: single word produces one letter", () => {
  assert.equal(getInitials("Jan"), "J");
});

test("getInitials: more than two words uses only first two", () => {
  assert.equal(getInitials("Jan Peeters Luc"), "JP");
});

test("getInitials: empty string returns empty string", () => {
  assert.equal(getInitials(""), "");
});

test("getInitials: whitespace-only string returns empty string", () => {
  assert.equal(getInitials("   "), "");
});

test("getInitials: lowercase input returns uppercase initials", () => {
  assert.equal(getInitials("jan peeters"), "JP");
});
```

- [ ] **Step 3: Run test to verify it fails**

```
npm test
```
Expected: error `Cannot find module './profile-helpers'`

- [ ] **Step 4: Create `src/utils/profile-helpers.ts`**

```ts
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}
```

- [ ] **Step 5: Create `src/domain/profile.ts`**

```ts
export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  avatarUri: string | null;
}

export const defaultProfile: UserProfile = {
  name: "",
  email: "",
  phone: "",
  avatarUri: null,
};
```

- [ ] **Step 6: Run tests to verify they pass**

```
npm test
```
Expected: all 6 new tests pass alongside existing tests.

- [ ] **Step 7: Commit**

```bash
git add src/domain/profile.ts src/utils/profile-helpers.ts src/utils/profile-helpers.test.ts package.json
git commit -m "feat: add UserProfile domain type and getInitials helper"
```

---

### Task 2: Repository layer

**Files:**
- Create: `src/repositories/interfaces/IProfileRepository.ts`
- Create: `src/repositories/local/profile.ts`
- Modify: `src/repositories/factory.ts`

- [ ] **Step 1: Create `src/repositories/interfaces/IProfileRepository.ts`**

```ts
import type { UserProfile } from "../../domain/profile";

export interface IProfileRepository {
  getProfile(): Promise<UserProfile>;
  saveProfile(profile: UserProfile): Promise<void>;
}
```

- [ ] **Step 2: Create `src/repositories/local/profile.ts`**

```ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { UserProfile } from "../../domain/profile";
import { defaultProfile } from "../../domain/profile";
import type { IProfileRepository } from "../interfaces/IProfileRepository";

const STORAGE_KEY = "@klikniet/profile";

export class LocalProfileRepository implements IProfileRepository {
  async getProfile(): Promise<UserProfile> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserProfile>;
        return { ...defaultProfile, ...parsed };
      }
    } catch {
      // unreadable — use default
    }
    return defaultProfile;
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }
}
```

- [ ] **Step 3: Update `src/repositories/factory.ts`**

```ts
import type { IAlertRepository } from "./interfaces/IAlertRepository";
import type { IConfigRepository } from "./interfaces/IConfigRepository";
import type { IProfileRepository } from "./interfaces/IProfileRepository";
import { LocalAlertRepository } from "./local/alerts";
import { LocalConfigRepository } from "./local/config";
import { LocalProfileRepository } from "./local/profile";
import { RemoteAlertRepository } from "./remote/alerts";
import { RemoteConfigRepository } from "./remote/config";
import { AlertRepositoryWithFallback, SafeonwebAlertRepository } from "./safeonweb-rss";

const useRemote = process.env.EXPO_PUBLIC_USE_REMOTE === "true";

export const alertRepository: IAlertRepository = useRemote
  ? new RemoteAlertRepository()
  : new AlertRepositoryWithFallback(new SafeonwebAlertRepository(), new LocalAlertRepository());

export const configRepository: IConfigRepository = useRemote
  ? new RemoteConfigRepository()
  : new LocalConfigRepository();

export const profileRepository: IProfileRepository = new LocalProfileRepository();
```

- [ ] **Step 4: Type-check**

```
npm run typecheck
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/repositories/interfaces/IProfileRepository.ts src/repositories/local/profile.ts src/repositories/factory.ts
git commit -m "feat: add LocalProfileRepository and wire into factory"
```

---

### Task 3: ProfileContext and AppProviders

**Files:**
- Create: `src/state/ProfileContext.tsx`
- Modify: `src/providers/AppProviders.tsx`

- [ ] **Step 1: Create `src/state/ProfileContext.tsx`**

```tsx
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import type { UserProfile } from "../domain/profile";
import { defaultProfile } from "../domain/profile";
import { profileRepository } from "../repositories/factory";

type ProfileContextValue = {
  profile: UserProfile;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue>({
  profile: defaultProfile,
  updateProfile: async () => {},
});

export function ProfileProvider({ children }: PropsWithChildren) {
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);

  useEffect(() => {
    profileRepository.getProfile().then((loaded) => {
      setProfile(loaded);
    }).catch(() => {
      // defaultProfile already set as initial state
    });
  }, []);

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    const updated = { ...profile, ...updates };
    await profileRepository.saveProfile(updated);
    setProfile(updated);
  }, [profile]);

  return (
    <ProfileContext.Provider value={{ profile, updateProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): UserProfile {
  return useContext(ProfileContext).profile;
}

export function useUpdateProfile() {
  return useContext(ProfileContext).updateProfile;
}
```

- [ ] **Step 2: Update `src/providers/AppProviders.tsx`**

```tsx
import type { PropsWithChildren } from "react";
import { StatusBar } from "expo-status-bar";

import { AppStateProvider } from "../state/app-state";
import { ConfigProvider } from "../state/ConfigContext";
import { ProfileProvider } from "../state/ProfileContext";
import { ThemeProvider, useTheme } from "../theme/ThemeContext";

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ConfigProvider>
      <ProfileProvider>
        <AppStateProvider>
          <ThemeProvider>
            <ThemedStatusBar />
            {children}
          </ThemeProvider>
        </AppStateProvider>
      </ProfileProvider>
    </ConfigProvider>
  );
}
```

- [ ] **Step 3: Type-check**

```
npm run typecheck
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/state/ProfileContext.tsx src/providers/AppProviders.tsx
git commit -m "feat: add ProfileContext and wire into AppProviders"
```

---

### Task 4: i18n keys

**Files:**
- Modify: `src/i18n/locales/nl.json`

- [ ] **Step 1: Add profile field keys to `src/i18n/locales/nl.json`**

Find the block starting at `"profile.conciergeBadge"` and add after `"profile.appInfoSubtitle"`:

```json
  "profile.fieldName": "Naam",
  "profile.fieldEmail": "E-mail",
  "profile.fieldPhone": "Telefoon",
  "profile.fieldNamePlaceholder": "Voeg je naam toe",
  "profile.fieldEmailPlaceholder": "Voeg je e-mailadres toe",
  "profile.fieldPhonePlaceholder": "Voeg je telefoonnummer toe"
```

- [ ] **Step 2: Commit**

```bash
git add src/i18n/locales/nl.json
git commit -m "feat: add profile field i18n keys"
```

---

### Task 5: Profile screen rewrite

**Files:**
- Modify: `app/(tabs)/profiel.tsx`

- [ ] **Step 1: Rewrite `app/(tabs)/profiel.tsx`**

Replace the entire file contents with:

```tsx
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
```

- [ ] **Step 2: Type-check**

```
npm run typecheck
```
Expected: no errors.

- [ ] **Step 3: Run tests**

```
npm test
```
Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add "app/(tabs)/profiel.tsx"
git commit -m "feat: rewrite profile screen with editable fields and photo avatar"
```

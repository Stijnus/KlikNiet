# Profile Page Design

**Date:** 2026-05-02  
**Status:** Approved

## Overview

Replace the static profile screen (hardcoded "Alex", no editable fields) with a real profile page where users can fill in their name, email, and phone number. Data persists locally on device. Avatar is a photo chosen from the camera roll, falling back to initials or a person icon.

## Architecture

### New files

| File | Purpose |
|------|---------|
| `src/domain/profile.ts` | `UserProfile` type and `defaultProfile` constant |
| `src/repositories/profile.ts` | AsyncStorage read/write for profile data |
| `src/state/ProfileContext.tsx` | `ProfileProvider`, `useProfile`, `useUpdateProfile` hooks |

### Modified files

| File | Change |
|------|--------|
| `src/providers/AppProviders.tsx` | Add `<ProfileProvider>` inside existing provider tree |
| `app/(tabs)/profiel.tsx` | Full rewrite — inline editable fields, photo avatar |

### Data model

```ts
interface UserProfile {
  name: string;
  email: string;
  phone: string;
  avatarUri: string | null;
}

const defaultProfile: UserProfile = {
  name: "",
  email: "",
  phone: "",
  avatarUri: null,
};
```

AsyncStorage key: `@klikniet/profile`

### ProfileContext pattern

Mirrors `ConfigContext` exactly:
- `useState(defaultProfile)` as initial state
- `useEffect` loads from AsyncStorage on mount
- `updateProfile(updates: Partial<UserProfile>)` merges, saves, and sets state
- Exports: `ProfileProvider`, `useProfile`, `useUpdateProfile`

## Profile Screen UI

### Avatar

- Circular container, 128×128 (same size as current)
- If `avatarUri` is set: renders the photo via `<Image>`
- If `name` is non-empty but no photo: renders initials (first letter of each word, max 2 characters, e.g. "Jan Peeters" → "JP")
- If name is empty and no photo: renders the existing `person` icon
- Tapping the avatar calls `ImagePicker.launchImageLibraryAsync` with `mediaTypes: "images"`, `allowsEditing: true`, `aspect: [1, 1]`, `quality: 0.8`
- On success, saves the resulting `uri` to profile via `updateProfile`

### Editable fields panel

A single `Surface` with `tone="muted"` and `variant="panel"` containing three rows:

| Row | Label (nl) | Keyboard type | TextInput props |
|-----|-----------|--------------|-----------------|
| Name | Naam | default | `autoCapitalize="words"` |
| Email | E-mail | `email-address` | `autoCapitalize="none"`, `autoCorrect={false}` |
| Phone | Telefoon | `phone-pad` | — |

Each row layout:
- `Row` with `justify="space-between"`, `align="center"`
- Left: `Meta` text in `textMuted` color (the label)
- Right: `TextInput` styled with Body typography (`fontFamily`, `fontSize`, `color`), `textAlign="right"`, no visible border
- `onBlur`: calls `updateProfile` with the updated field

Rows are separated by a thin tonal divider (using `colors.surfaceContainerHighest` background, 1px height) — consistent with the no-borders design system rule.

### Badge

The "Digitaal Conciërge Ingeschakeld" badge is shown below the avatar only when `profile.name` is non-empty. Hidden for anonymous users.

### Avatar name display

The `Display` text showing the user's name below the avatar:
- Shows `profile.name` if non-empty
- Shows nothing (omitted entirely) if name is empty — no placeholder text

### Footer

Unchanged: `Surface tone="muted"` panel with app version and tagline.

## Save behavior

- Auto-save on blur (no explicit save button)
- `updateProfile` is called with a partial update containing only the changed field
- No debounce needed — blur fires once per field

## Error handling

- `ImagePicker` errors: silently ignored (picker cancelled or permission denied — no alert needed)
- AsyncStorage errors on load: `defaultProfile` is already set as initial state, so the app stays functional
- AsyncStorage errors on save: silently ignored for MVP (no toast/retry)

## Out of scope

- Profile photo upload to a backend (no backend exists)
- Email/phone validation (MVP — trust the user)
- Avatar deletion (can be replaced by picking a new photo)
- Notification preferences screen (the `profile.notifications` i18n key exists but the screen is not built)

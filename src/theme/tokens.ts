import type { TextStyle, ViewStyle } from "react-native";
import type { ColorSchemeName } from "react-native";

export function withOpacity(hex: string, opacity: number) {
  const normalized = hex.replace("#", "");
  const value = normalized.length === 3
    ? normalized
        .split("")
        .map((char) => `${char}${char}`)
        .join("")
    : normalized;
  const red = parseInt(value.slice(0, 2), 16);
  const green = parseInt(value.slice(2, 4), 16);
  const blue = parseInt(value.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedThemeName = "light" | "dark";

const lightBaseColors = {
  background: "#F7F9FB",
  surface: "#F7F9FB",
  surfaceContainer: "#ECEEF0",
  surfaceContainerHigh: "#E6E8EA",
  surfaceContainerHighest: "#E0E3E5",
  surfaceContainerLow: "#F2F4F6",
  surfaceContainerLowest: "#FFFFFF",
  surfaceDim: "#D8DADC",
  primary: "#004494",
  primaryContainer: "#005BC1",
  primaryFixedDim: "#ADC6FF",
  secondary: "#515F74",
  secondaryContainer: "#D5E3FC",
  onSecondaryContainer: "#57657A",
  tertiary: "#920028",
  tertiaryContainer: "#BF0037",
  tertiaryFixed: "#FFDADA",
  tertiaryFixedDim: "#FFB3B6",
  onTertiaryFixed: "#FFF5F5",
  error: "#BA1A1A",
  errorContainer: "#FFDAD6",
  onBackground: "#191C1E",
  onSurface: "#191C1E",
  onSurfaceVariant: "#424753",
  outline: "#727784",
  outlineVariant: "#C2C6D5",
  white: "#FFFFFF",
} as const;

const darkBaseColors = {
  background: "#101418",
  surface: "#101418",
  surfaceContainer: "#1B2026",
  surfaceContainerHigh: "#252B33",
  surfaceContainerHighest: "#303741",
  surfaceContainerLow: "#151A20",
  surfaceContainerLowest: "#0B0F13",
  surfaceDim: "#080B0F",
  primary: "#9FC8FF",
  primaryContainer: "#D1E4FF",
  primaryFixedDim: "#5E94DC",
  secondary: "#B8C7DD",
  secondaryContainer: "#27384D",
  onSecondaryContainer: "#DCE8F8",
  tertiary: "#FFB3B6",
  tertiaryContainer: "#8F2336",
  tertiaryFixed: "#4E111E",
  tertiaryFixedDim: "#7A1E30",
  onTertiaryFixed: "#FFEDEE",
  error: "#FFB4AB",
  errorContainer: "#5F1514",
  onBackground: "#F7F9FB",
  onSurface: "#F7F9FB",
  onSurfaceVariant: "#C8D0DA",
  outline: "#929AA6",
  outlineVariant: "#444C58",
  white: "#FFFFFF",
} as const;

type BaseColors = Record<keyof typeof lightBaseColors, string>;

function buildColors(baseColors: BaseColors, mode: ResolvedThemeName) {
  const dark = mode === "dark";
  return {
    ...baseColors,
    backgroundMuted: baseColors.surfaceContainer,
    backgroundDeep: baseColors.surfaceDim,
    backgroundStrong: baseColors.surfaceContainerHigh,
    backgroundAccent: baseColors.secondaryContainer,
    surfaceElevated: baseColors.surfaceContainerLowest,
    surfaceTint: baseColors.primaryContainer,
    surfaceSoft: baseColors.surfaceContainerLow,
    surfacePrimary: baseColors.surfaceContainerLowest,
    surfaceSecondary: baseColors.surfaceContainerLow,
    surfaceAccent: baseColors.secondaryContainer,
    surfaceCritical: baseColors.errorContainer,
    surfaceMuted: baseColors.surfaceContainerHigh,
    surfaceRaised: baseColors.surfaceContainerLowest,
    surfaceQuiet: baseColors.surfaceContainerLow,
    blueDeep: baseColors.primary,
    blue: baseColors.primaryContainer,
    blueSoft: baseColors.secondaryContainer,
    brand: baseColors.primary,
    brandSoft: baseColors.secondaryContainer,
    brandDeep: baseColors.primary,
    brandMuted: withOpacity(baseColors.primary, dark ? 0.7 : 0.42),
    brandTint: withOpacity(baseColors.primary, dark ? 0.28 : 0.18),
    brandSoftMuted: withOpacity(baseColors.secondaryContainer, dark ? 0.62 : 0.45),
    gold: baseColors.secondary,
    success: baseColors.onSecondaryContainer,
    successSoft: baseColors.secondaryContainer,
    caution: dark ? "#F4D87A" : "#7B661A",
    cautionSoft: dark ? "#3C341A" : "#F3E9C5",
    suspicious: baseColors.tertiary,
    suspiciousSoft: baseColors.tertiaryFixed,
    suspiciousMuted: withOpacity(baseColors.tertiary, dark ? 0.8 : 0.65),
    suspiciousTint: withOpacity(baseColors.tertiary, dark ? 0.14 : 0.05),
    danger: baseColors.error,
    dangerSoft: baseColors.errorContainer,
    textStrong: baseColors.onBackground,
    textSoft: baseColors.onSurfaceVariant,
    textMuted: baseColors.outline,
    ink: baseColors.onBackground,
    inkMuted: baseColors.onSurfaceVariant,
    inkSoft: baseColors.outline,
    text: baseColors.onBackground,
    textPrimary: baseColors.onBackground,
    textSecondary: baseColors.onSurfaceVariant,
    borderSoft: withOpacity(baseColors.outlineVariant, dark ? 0.34 : 0.2),
    borderSubtle: withOpacity(baseColors.outlineVariant, dark ? 0.26 : 0.16),
    overlay: withOpacity(baseColors.onSurface, dark ? 0.12 : 0.06),
    glass: withOpacity(baseColors.surfaceContainerLowest, dark ? 0.82 : 0.74),
    glassStrong: withOpacity(baseColors.surfaceContainerLowest, dark ? 0.92 : 0.88),
    glassTint: withOpacity(baseColors.secondaryContainer, dark ? 0.62 : 0.45),
    focusRing: withOpacity(baseColors.primary, dark ? 0.54 : 0.4),
  } as const;
}

export const themeColors = {
  light: buildColors(lightBaseColors, "light"),
  dark: buildColors(darkBaseColors, "dark"),
} as const;

export type ThemeColors = typeof themeColors.light;

export function resolveThemeName(
  preference: ThemePreference,
  colorScheme: ColorSchemeName
): ResolvedThemeName {
  if (preference === "dark" || preference === "light") {
    return preference;
  }
  return colorScheme === "dark" ? "dark" : "light";
}

let activeThemeColors: ThemeColors = themeColors.light;

export function setActiveThemeColors(name: ResolvedThemeName) {
  activeThemeColors = themeColors[name];
}

export const colors = new Proxy({} as ThemeColors, {
  get(_target, prop: string | symbol) {
    return activeThemeColors[prop as keyof ThemeColors];
  },
}) as ThemeColors;

export function buildGradients(theme: ThemeColors) {
  return {
    primary: [theme.primary, theme.primaryContainer] as const,
    primaryPressed: [theme.primaryContainer, theme.primaryFixedDim] as const,
    hero: [withOpacity(theme.secondaryContainer, 0.92), withOpacity(theme.surfaceContainerLowest, 0.98)] as const,
    canvas: [theme.background, theme.surfaceContainerLow, theme.surfaceContainerHigh] as const,
    emergency: [theme.tertiary, theme.error] as const,
  } as const;
}

export const themeGradients = {
  light: buildGradients(themeColors.light),
  dark: buildGradients(themeColors.dark),
} as const;

export const gradients = themeGradients.light;

const numericSpacing = {
  0: 0,
  4: 4,
  8: 8,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
  28: 28,
  32: 32,
  40: 40,
  48: 48,
  56: 56,
  64: 64,
} as const;

export const spacing = {
  ...numericSpacing,
  xxs: numericSpacing[4],
  xs: numericSpacing[8],
  sm: numericSpacing[12],
  md: numericSpacing[16],
  lg: numericSpacing[24],
  xl: numericSpacing[32],
  xxl: numericSpacing[40],
  xxxl: numericSpacing[48],
} as const;

export const radii = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  xxl: 40,
  pill: 9999,
} as const;

export const radius = radii;

export const shadows = {
  soft: {
    shadowColor: colors.onSurface,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.05,
    shadowRadius: 24,
    elevation: 3,
  } satisfies ViewStyle,
  card: {
    shadowColor: colors.onSurface,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.06,
    shadowRadius: 30,
    elevation: 4,
  } satisfies ViewStyle,
  raised: {
    shadowColor: colors.onSurface,
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.08,
    shadowRadius: 34,
    elevation: 5,
  } satisfies ViewStyle,
  glow: {
    shadowColor: colors.primaryContainer,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 0,
  } satisfies ViewStyle,
} as const;

type TypographyScale = Record<string, TextStyle>;

const fontFamily = {
  headline: "PublicSans_700Bold",
  headlineStrong: "PublicSans_600SemiBold",
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansStrong: "Inter_600SemiBold",
} as const;

const display: TextStyle = {
  fontFamily: fontFamily.headline,
  fontSize: 44,
  lineHeight: 48,
  letterSpacing: -1.15,
  color: colors.textPrimary,
};

const screenTitle: TextStyle = {
  fontFamily: fontFamily.headline,
  fontSize: 22,
  lineHeight: 28,
  letterSpacing: -0.45,
  color: colors.textPrimary,
};

const sectionTitle: TextStyle = {
  fontFamily: fontFamily.headline,
  fontSize: 24,
  lineHeight: 28,
  letterSpacing: -0.4,
  color: colors.textPrimary,
};

const cardTitle: TextStyle = {
  fontFamily: fontFamily.headline,
  fontSize: 18,
  lineHeight: 24,
  letterSpacing: -0.3,
  color: colors.textPrimary,
};

export const typography: TypographyScale = {
  display,
  screenTitle,
  sectionTitle,
  cardTitle,
  body: {
    fontFamily: fontFamily.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  bodyStrong: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  meta: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.textSoft,
  },
  eyebrow: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.35,
    color: colors.textSoft,
    textTransform: "uppercase",
  },
  label: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.2,
    color: colors.textSoft,
  },
  caption: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  button: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: colors.white,
  },
  hero: display,
  displayLarge: display,
  h1: screenTitle,
  heading: screenTitle,
  h2: sectionTitle,
  h3: cardTitle,
  title: cardTitle,
};

export const typeScale = {
  hero: { fontSize: 52, letterSpacing: -1.4, lineHeight: 56 },
  display: { fontSize: 34, letterSpacing: -0.9, lineHeight: 40 },
  title: { fontSize: 22, lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 24 },
  label: { fontSize: 14, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 18 },
} as const;

export const layout = {
  screenPadding: 20,
  contentGap: spacing.lg,
  maxWidth: 520,
  tabBarHeight: 74,
} as const;

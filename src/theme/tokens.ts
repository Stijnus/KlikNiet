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
  background: "#f6f8fb",
  surface: "#f6f8fb",
  surfaceContainer: "#ededf5",
  surfaceContainerHigh: "#e8e7ef",
  surfaceContainerHighest: "#e2e2e9",
  surfaceContainerLow: "#edf2f8",
  surfaceContainerLowest: "#ffffff",
  surfaceDim: "#d9d9e1",
  primary: "#004494",
  primaryContainer: "#e8f0fb",
  primaryFixedDim: "#adc6ff",
  secondary: "#4648d4",
  secondaryContainer: "#6063ee",
  onSecondaryContainer: "#fffbff",
  tertiary: "#591e00",
  tertiaryContainer: "#7d2e01",
  tertiaryFixed: "#ffdbcd",
  tertiaryFixedDim: "#ffb596",
  onTertiaryFixed: "#360f00",
  error: "#ba1a1a",
  errorContainer: "#ffdad6",
  onBackground: "#1a1b21",
  onSurface: "#1a1b21",
  onSurfaceVariant: "#434751",
  outline: "#737783",
  outlineVariant: "#c3c6d3",
  white: "#ffffff",
} as const;

const darkBaseColors = {
  background: "#0c0e13",
  surface: "#0c0e13",
  surfaceContainer: "#1a1b21",
  surfaceContainerHigh: "#23252c",
  surfaceContainerHighest: "#2e3038",
  surfaceContainerLow: "#14151b",
  surfaceContainerLowest: "#080910",
  surfaceDim: "#07080e",
  primary: "#adc6ff",
  primaryContainer: "#004494",
  primaryFixedDim: "#638dd4",
  secondary: "#c0c1ff",
  secondaryContainer: "#2f2ebe",
  onSecondaryContainer: "#e0dfff",
  tertiary: "#ffb596",
  tertiaryContainer: "#5c2100",
  tertiaryFixed: "#462600",
  tertiaryFixedDim: "#793014",
  onTertiaryFixed: "#ffedde",
  error: "#ffb4ab",
  errorContainer: "#5f1514",
  onBackground: "#f0f0f8",
  onSurface: "#f0f0f8",
  onSurfaceVariant: "#c4c6d3",
  outline: "#8d909d",
  outlineVariant: "#434751",
  white: "#ffffff",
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
    gold: dark ? "#d4b55e" : "#7a6622",
    success: dark ? "#8cd790" : "#256b2a",
    successSoft: dark ? "#1b3a1e" : "#d8f0db",
    caution: dark ? "#F4D87A" : "#7B661A",
    cautionSoft: dark ? "#3C341A" : "#F3E9C5",
    suspicious: baseColors.tertiary,
    suspiciousSoft: baseColors.tertiaryFixed,
    suspiciousMuted: withOpacity(baseColors.tertiary, dark ? 0.8 : 0.65),
    suspiciousTint: withOpacity(baseColors.tertiary, dark ? 0.14 : 0.05),
    danger: baseColors.error,
    dangerSoft: baseColors.errorContainer,
    text: baseColors.onBackground,
    textSoft: baseColors.onSurfaceVariant,
    textMuted: baseColors.outline,
    borderSoft: baseColors.outlineVariant,
    borderSubtle: withOpacity(baseColors.outlineVariant, dark ? 0.26 : 0.16),
    overlay: withOpacity(baseColors.onSurface, dark ? 0.12 : 0.06),
    glass: withOpacity(baseColors.surfaceContainerLowest, dark ? 0.82 : 0.74),
    glassStrong: withOpacity(baseColors.surfaceContainerLowest, dark ? 0.92 : 0.88),
    glassTint: withOpacity(baseColors.secondaryContainer, dark ? 0.62 : 0.45),
    focusRing: withOpacity(baseColors.primary, dark ? 0.54 : 0.4),
    onPrimary: dark ? "#002752" : "#ffffff",
    onDanger: dark ? "#690005" : "#ffffff",
    textInverse: dark ? baseColors.onBackground : "#FFFFFF",
    surfaceEmphasis: baseColors.surfaceContainer,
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
  xs: 8,
  sm: 12,
  md: 16,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 9999,
} as const;

export const radius = radii;

export type RadiusToken = keyof typeof radii;

export const iconSizes = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 24,
  xxl: 28,
  hero: 32,
  display: 52,
} as const;

export type IconSize = keyof typeof iconSizes;

export const iconContainers = {
  sm: 28,
  md: 36,
  lg: 44,
  xl: 56,
} as const;

export type IconContainer = keyof typeof iconContainers;

export const opacity = {
  pressed: 0.88,
  disabled: 0.5,
  ghost: 0.65,
  glass: 0.74,
  glassDark: 0.82,
  focusRing: 0.4,
} as const;

export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
  ease: "ease-out" as const,
} as const;

export const z = {
  base: 0,
  surface: 1,
  raised: 2,
  sticky: 10,
  modal: 100,
  toast: 1000,
} as const;

export const minTouchTarget = 48;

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
    shadowColor: colors.primary,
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
  fontSize: 30,
  lineHeight: 38,
  letterSpacing: -0.8,
  color: colors.text,
};

const screenTitle: TextStyle = {
  fontFamily: fontFamily.headline,
  fontSize: 22,
  lineHeight: 28,
  letterSpacing: -0.4,
  color: colors.text,
};

const sectionTitle: TextStyle = {
  fontFamily: fontFamily.headlineStrong,
  fontSize: 24,
  lineHeight: 32,
  letterSpacing: -0.25,
  color: colors.text,
};

const cardTitle: TextStyle = {
  fontFamily: fontFamily.headline,
  fontSize: 18,
  lineHeight: 24,
  letterSpacing: -0.25,
  color: colors.text,
};

export const typography: TypographyScale = {
  display,
  screenTitle,
  sectionTitle,
  cardTitle,
  body: {
    fontFamily: fontFamily.sans,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  bodyStrong: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  meta: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.25,
    color: colors.textSoft,
  },
  eyebrow: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 1,
    color: colors.textSoft,
    textTransform: "uppercase",
  },
  label: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.15,
    color: colors.textSoft,
  },
  caption: {
    fontFamily: fontFamily.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  button: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 16,
    lineHeight: 24,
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
  hero: { fontSize: 40, letterSpacing: -0.8, lineHeight: 48 },
  display: { fontSize: 32, letterSpacing: -0.3, lineHeight: 40 },
  title: { fontSize: 24, lineHeight: 32 },
  body: { fontSize: 16, lineHeight: 24 },
  label: { fontSize: 14, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 18 },
} as const;

export const layout = {
  screenPadding: 24,
  contentGap: spacing.lg,
  maxWidth: 520,
  tabBarHeight: 74,
} as const;

export function resolveSurfaceSpacing(value?: keyof typeof spacing | number) {
  if (typeof value === "string" && value in spacing) {
    return spacing[value];
  }
  return value;
}

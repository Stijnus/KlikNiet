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

// Mint & Peach Editorial Command — Light Mode (beLegit-inspired sage paper & forest-pine ink)
const lightBaseColors = {
  background: "#EDF3EF",
  surface: "#EDF3EF",
  surfaceContainer: "#DCEBE3",
  surfaceContainerHigh: "#D3E4DB",
  surfaceContainerHighest: "#C9DCD3",
  surfaceContainerLow: "#E4EEE8",
  surfaceContainerLowest: "#FFFFFF",
  surfaceDim: "#BFD5CA",
  primary: "#06231F",
  primaryContainer: "#DCEBE3",
  primaryFixedDim: "#89C4AD",
  secondary: "#0A6B4B",
  secondaryContainer: "#2EE6A0",
  onSecondaryContainer: "#06231F",
  tertiary: "#7C2D12",
  tertiaryContainer: "#FF8A5B",
  tertiaryFixed: "#FDE7D8",
  tertiaryFixedDim: "#FFD9A0",
  onTertiaryFixed: "#431407",
  error: "#A61B1B",
  errorContainer: "#FDECEB",
  onBackground: "#06231F",
  onSurface: "#06231F",
  onSurfaceVariant: "#354F47",
  outline: "#526860",
  outlineVariant: "#C9DCD3",
  white: "#FFFFFF",
} as const;

// Deep Pine Night — Dark Mode
const darkBaseColors = {
  background: "#061A17",
  surface: "#061A17",
  surfaceContainer: "#12312C",
  surfaceContainerHigh: "#183C36",
  surfaceContainerHighest: "#224A43",
  surfaceContainerLow: "#09201D",
  surfaceContainerLowest: "#0C2622",
  surfaceDim: "#041310",
  primary: "#2EE6A0",
  primaryContainer: "#0D382E",
  primaryFixedDim: "#1EB57C",
  secondary: "#7AECC0",
  secondaryContainer: "#0D4A36",
  onSecondaryContainer: "#DDF7EC",
  tertiary: "#FFB08E",
  tertiaryContainer: "#FF8A5B",
  tertiaryFixed: "#3E190C",
  tertiaryFixedDim: "#5C2612",
  onTertiaryFixed: "#FFE8DD",
  error: "#FFB4AB",
  errorContainer: "#591513",
  onBackground: "#EDF3EF",
  onSurface: "#EDF3EF",
  onSurfaceVariant: "#AFC4BC",
  outline: "#7A948A",
  outlineVariant: "#23463F",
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
    brandTint: withOpacity(baseColors.primary, dark ? 0.28 : 0.14),
    brandSoftMuted: withOpacity(baseColors.secondaryContainer, dark ? 0.62 : 0.45),
    gold: dark ? "#F8D07A" : "#7A4608",
    success: dark ? "#7DE5B6" : "#0A5C3F",
    successSoft: dark ? "#10372A" : "#DCEBE3",
    caution: dark ? "#F8D07A" : "#7A4608",
    cautionSoft: dark ? "#3A2B0E" : "#FBF0D9",
    suspicious: baseColors.tertiary,
    suspiciousSoft: baseColors.tertiaryFixed,
    suspiciousMuted: withOpacity(baseColors.tertiary, dark ? 0.85 : 0.75),
    suspiciousTint: withOpacity(baseColors.tertiary, dark ? 0.16 : 0.06),
    danger: baseColors.error,
    dangerSoft: baseColors.errorContainer,
    coral: "#FF8A5B",
    onCoral: "#06231F",
    coralSubtle: "#431407",
    mint: "#2EE6A0",
    onMint: "#06231F",
    mintSubtle: "#063628",
    jade: dark ? "#7AECC0" : "#0A6B4B",
    pineDark: "#06231F",
    onPineDark: "#EDF3EF",
    pineHairline: "rgba(255,255,255,0.12)",
    peachGlow: "#FFD9A0",
    hairline: dark ? "#1C3B35" : "#E0EBE5",
    text: baseColors.onBackground,
    textSoft: baseColors.onSurfaceVariant,
    textMuted: baseColors.outline,
    borderSoft: baseColors.outlineVariant,
    borderSubtle: withOpacity(baseColors.outlineVariant, dark ? 0.45 : 0.65),
    overlay: withOpacity(baseColors.onSurface, dark ? 0.12 : 0.05),
    glass: withOpacity(baseColors.surfaceContainerLowest, dark ? 0.86 : 0.82),
    glassStrong: withOpacity(baseColors.surfaceContainerLowest, dark ? 0.94 : 0.94),
    glassTint: withOpacity(baseColors.secondaryContainer, dark ? 0.42 : 0.35),
    focusRing: withOpacity(baseColors.primary, dark ? 0.54 : 0.35),
    onPrimary: dark ? "#06231F" : "#FFFFFF",
    onDanger: dark ? "#5C0A09" : "#FFFFFF",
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
  const isDark = theme.background === darkBaseColors.background;
  return {
    primary: [theme.primary, theme.primaryContainer] as const,
    primaryPressed: [theme.primaryContainer, theme.primaryFixedDim] as const,
    hero: isDark
      ? (["#0D342B", "#2C1B15", "#061A17"] as const)
      : (["#B4E8D2", "#F4BBA0", "#EDF3EF"] as const),
    canvas: [theme.background, theme.surfaceContainerLow, theme.surfaceContainerHigh] as const,
    emergency: [theme.coral, "#F2794B"] as const,
    darkCard: ["#092F29", "#06231F"] as const,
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
  lg: 20,
  xl: 24,
  xxl: 28,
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
  pressed: 0.86,
  disabled: 0.5,
  ghost: 0.65,
  glass: 0.82,
  glassDark: 0.88,
  focusRing: 0.35,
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
    shadowColor: "#06231F",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  } satisfies ViewStyle,
  card: {
    shadowColor: "#06231F",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 3,
  } satisfies ViewStyle,
  raised: {
    shadowColor: "#06231F",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.09,
    shadowRadius: 26,
    elevation: 4,
  } satisfies ViewStyle,
  glow: {
    shadowColor: "#06231F",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 0,
  } satisfies ViewStyle,
} as const;

type TypographyScale = Record<string, TextStyle>;

const fontFamily = {
  headlineLight: "PublicSans_400Regular",
  headlineMedium: "PublicSans_500Medium",
  headlineStrong: "PublicSans_600SemiBold",
  headline: "PublicSans_700Bold",
  editorialItalic: "Newsreader_400Regular_Italic",
  editorialItalicMedium: "Newsreader_500Medium_Italic",
  editorialSerif: "Newsreader_600SemiBold",
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansStrong: "Inter_600SemiBold",
} as const;

const display: TextStyle = {
  fontFamily: fontFamily.headlineLight,
  fontSize: 33,
  lineHeight: 37,
  letterSpacing: -0.9,
  color: colors.text,
};

const screenTitle: TextStyle = {
  fontFamily: fontFamily.headlineLight,
  fontSize: 28,
  lineHeight: 33,
  letterSpacing: -0.65,
  color: colors.text,
};

const sectionTitle: TextStyle = {
  fontFamily: fontFamily.headlineStrong,
  fontSize: 20,
  lineHeight: 26,
  letterSpacing: -0.35,
  color: colors.text,
};

const cardTitle: TextStyle = {
  fontFamily: fontFamily.headlineStrong,
  fontSize: 16,
  lineHeight: 22,
  letterSpacing: -0.25,
  color: colors.text,
};

const editorialRegular: TextStyle = {
  fontFamily: fontFamily.headlineLight,
  fontSize: 28,
  lineHeight: 33,
  letterSpacing: -0.7,
  color: colors.text,
};

const editorialItalic: TextStyle = {
  fontFamily: fontFamily.editorialItalic,
  fontSize: 30,
  lineHeight: 34,
  letterSpacing: -0.5,
  color: colors.jade,
};

const editorialStepNum: TextStyle = {
  fontFamily: fontFamily.editorialItalicMedium,
  fontSize: 15,
  lineHeight: 20,
  color: colors.mint,
};

export const typography: TypographyScale = {
  display,
  screenTitle,
  sectionTitle,
  cardTitle,
  editorialRegular,
  editorialItalic,
  editorialStepNum,
  body: {
    fontFamily: fontFamily.sans,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  bodyStrong: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  meta: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: colors.textSoft,
  },
  eyebrow: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    color: colors.textSoft,
    textTransform: "uppercase",
  },
  label: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: colors.textSoft,
  },
  caption: {
    fontFamily: fontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },
  button: {
    fontFamily: fontFamily.sansStrong,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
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
  hero: { fontSize: 36, letterSpacing: -0.9, lineHeight: 40 },
  display: { fontSize: 32, letterSpacing: -0.6, lineHeight: 36 },
  title: { fontSize: 22, lineHeight: 28 },
  body: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 17 },
} as const;

export const layout = {
  screenPadding: 18,
  contentGap: spacing.md,
  maxWidth: 520,
  tabBarHeight: 62,
} as const;

export function resolveSurfaceSpacing(value?: keyof typeof spacing | number) {
  if (typeof value === "string" && value in spacing) {
    return spacing[value];
  }
  return value;
}

import type { TextStyle, ViewStyle } from "react-native";

function withOpacity(hex: string, opacity: number) {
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

const baseColors = {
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

export const colors = {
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
  brandMuted: withOpacity(baseColors.primary, 0.42),
  brandTint: withOpacity(baseColors.primary, 0.18),
  brandSoftMuted: withOpacity(baseColors.secondaryContainer, 0.45),
  gold: baseColors.secondary,
  success: baseColors.onSecondaryContainer,
  successSoft: baseColors.secondaryContainer,
  caution: "#7B661A",
  cautionSoft: "#F3E9C5",
  suspicious: baseColors.tertiary,
  suspiciousSoft: baseColors.tertiaryFixed,
  suspiciousMuted: withOpacity(baseColors.tertiary, 0.65),
  suspiciousTint: withOpacity(baseColors.tertiary, 0.05),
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
  borderSoft: withOpacity(baseColors.outlineVariant, 0.2),
  borderSubtle: withOpacity(baseColors.outlineVariant, 0.16),
  overlay: withOpacity(baseColors.onSurface, 0.06),
  glass: withOpacity(baseColors.surfaceContainerLowest, 0.74),
  glassStrong: withOpacity(baseColors.surfaceContainerLowest, 0.88),
  glassTint: withOpacity(baseColors.secondaryContainer, 0.45),
  focusRing: withOpacity(baseColors.primary, 0.4),
} as const;

export const gradients = {
  primary: [colors.primary, colors.primaryContainer] as const,
  primaryPressed: [colors.primaryContainer, colors.primaryFixedDim] as const,
  hero: [withOpacity(colors.secondaryContainer, 0.92), withOpacity(colors.surfaceContainerLowest, 0.98)] as const,
  canvas: [colors.background, colors.surfaceContainerLow, colors.surfaceContainerHigh] as const,
  emergency: [colors.tertiary, colors.error] as const,
} as const;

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

import {
  createContext,
  useContext,
  useMemo,
  type PropsWithChildren,
} from "react";
import { useColorScheme } from "react-native";

import { useConfig } from "../state/ConfigContext";
import {
  buildGradients,
  resolveThemeName,
  setActiveThemeColors,
  themeColors,
  type ResolvedThemeName,
  type ThemeColors,
} from "./tokens";

type ThemeContextValue = {
  name: ResolvedThemeName;
  colors: ThemeColors;
  gradients: ReturnType<typeof buildGradients>;
  isDark: boolean;
};

const fallbackTheme: ThemeContextValue = {
  name: "light",
  colors: themeColors.light,
  gradients: buildGradients(themeColors.light),
  isDark: false,
};

const ThemeContext = createContext<ThemeContextValue>(fallbackTheme);

export function ThemeProvider({ children }: PropsWithChildren) {
  const config = useConfig();
  const colorScheme = useColorScheme();
  const name = resolveThemeName(config.theme, colorScheme);
  setActiveThemeColors(name);

  const value = useMemo<ThemeContextValue>(() => {
    const colors = themeColors[name];
    return {
      name,
      colors,
      gradients: buildGradients(colors),
      isDark: name === "dark",
    };
  }, [name]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useThemeColors() {
  return useTheme().colors;
}

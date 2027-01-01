import type { SupportedLocale, TranslationKey } from "./types";
import nlStrings from "./locales/nl.json";

type Strings = Record<string, string>;

function unwrapStrings(mod: unknown): Strings {
  if (mod && typeof mod === "object" && "default" in mod) {
    return (mod as { default: Strings }).default;
  }
  return mod as Strings;
}

const locales: Record<SupportedLocale, () => Promise<Strings>> = {
  nl: async () => nlStrings as Strings,
  fr: async () => unwrapStrings(await import("./locales/fr.json")),
  en: async () => unwrapStrings(await import("./locales/en.json")),
  de: async () => unwrapStrings(await import("./locales/de.json")),
};

let currentLocale: SupportedLocale = "nl";
let currentStrings: Strings = nlStrings as Strings;
let localeRequestId = 0;
const listeners = new Set<() => void>();

export function t(key: TranslationKey, vars?: Record<string, string | number>): string {
  let value: string = currentStrings[key] ?? (nlStrings as Strings)[key] ?? key;
  if (vars) {
    value = value.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? `{{${k}}}`));
  }
  return value;
}

export async function setLocale(locale: SupportedLocale): Promise<void> {
  if (locale === currentLocale && currentStrings !== (nlStrings as Strings)) return;
  const requestId = ++localeRequestId;
  const loaded = await locales[locale]();
  if (requestId !== localeRequestId) return;
  currentLocale = locale;
  currentStrings = loaded;
  listeners.forEach((fn) => fn());
}

export function getLocale(): SupportedLocale {
  return currentLocale;
}

export function detectLocale(): SupportedLocale {
  try {
    // expo-localization is a peer dep — lazy import to avoid test crashes
    const { getLocales } = require("expo-localization") as { getLocales: () => { languageCode: string | null }[] };
    const lang = getLocales()[0]?.languageCode ?? "nl";
    const supported: SupportedLocale[] = ["nl", "fr", "en", "de"];
    return supported.includes(lang as SupportedLocale) ? (lang as SupportedLocale) : "nl";
  } catch {
    return "nl";
  }
}

// React hook — call in any component that renders translated text
export function useLocale(): SupportedLocale {
  // Lazy require to keep this module importable from service files (no React dependency at module level)
  const { useState, useEffect } = require("react") as typeof import("react");
  const [locale, setLocaleState] = useState<SupportedLocale>(currentLocale);

  useEffect(() => {
    const update = () => setLocaleState(currentLocale);
    listeners.add(update);
    setLocaleState(currentLocale);
    return () => { listeners.delete(update); };
  }, []);

  return locale;
}

export function useT(): typeof t {
  useLocale();
  return t;
}

import nlJson from "./locales/nl.json";

export type SupportedLocale = "nl" | "fr" | "en" | "de";
export type TranslationKey = keyof typeof nlJson;

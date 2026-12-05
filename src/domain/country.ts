import type { EmergencyAction } from "./scan";
import type { TranslationKey } from "../i18n/types";

export const countryCodes = ["BE", "NL", "LU"] as const;
export type CountryCode = (typeof countryCodes)[number];

export interface CountryProfile {
  code: CountryCode;
  labelKey: TranslationKey;
  alertSourceLabel: string;
  trustedDomains: string[];
  brandKeywords: string[];
  phone: {
    countryCode: string;
    mobilePrefixes: string[];
    landlinePattern: RegExp;
    premiumPattern: RegExp | null;
  };
  emergencyContacts: EmergencyAction[];
}

export function isCountryCode(value: unknown): value is CountryCode {
  return typeof value === "string" && countryCodes.includes(value as CountryCode);
}

export function detectCountryFromRegion(region: string | null | undefined): CountryCode {
  const normalized = region?.toUpperCase();
  return isCountryCode(normalized) ? normalized : "BE";
}

export function detectDeviceCountry(): CountryCode {
  try {
    // expo-localization is lazy-loaded so tests and service imports stay Node-safe.
    const { getLocales } = require("expo-localization") as { getLocales: () => { regionCode?: string | null }[] };
    return detectCountryFromRegion(getLocales()[0]?.regionCode);
  } catch {
    return "BE";
  }
}

const countryProfiles: Record<CountryCode, CountryProfile> = {
  BE: {
    code: "BE",
    labelKey: "country.BE",
    alertSourceLabel: "FOD Economie",
    trustedDomains: [
      "safeonweb.be",
      "belgium.be",
      "myminfin.be",
      "belfius.be",
      "kbc.be",
      "ing.be",
      "bnpparibasfortis.be",
      "argenta.be",
      "beobank.be",
      "keytradebank.be",
      "bpost.be",
      "itsme-id.com",
      "bancontact.com",
    ],
    brandKeywords: [
      "safeonweb",
      "belfius",
      "kbc",
      "ing",
      "bnp",
      "argenta",
      "beobank",
      "keytrade",
      "itsme",
      "bancontact",
      "bpost",
      "myminfin",
    ],
    phone: {
      countryCode: "32",
      mobilePrefixes: ["4"],
      landlinePattern: /^[1-9]\d{7,8}$/,
      premiumPattern: /^(70|90)/,
    },
    emergencyContacts: [
      {
        id: "safeonweb",
        label: "emergency.contact.safeonweb.label",
        description: "emergency.contact.safeonweb.description",
        kind: "web",
        href: "https://safeonweb.be/nl",
        variant: "primary",
      },
      {
        id: "police",
        label: "emergency.contact.police.label",
        description: "emergency.contact.police.description",
        kind: "phone",
        href: "tel:101",
        variant: "primary",
      },
    ],
  },
  NL: {
    code: "NL",
    labelKey: "country.NL",
    alertSourceLabel: "AFM / Politie",
    trustedDomains: [
      "fraudehelpdesk.nl",
      "veiliginternetten.nl",
      "politie.nl",
      "rijksoverheid.nl",
      "digid.nl",
      "belastingdienst.nl",
      "postnl.nl",
      "marktplaats.nl",
      "rabobank.nl",
      "abnamro.nl",
      "ing.nl",
      "snsbank.nl",
    ],
    brandKeywords: [
      "fraudehelpdesk",
      "digid",
      "belastingdienst",
      "postnl",
      "marktplaats",
      "rabobank",
      "abn",
      "ing",
      "sns",
      "politie",
    ],
    phone: {
      countryCode: "31",
      mobilePrefixes: ["6"],
      landlinePattern: /^[1-9]\d{8}$/,
      premiumPattern: /^(90|800|900)/,
    },
    emergencyContacts: [
      {
        id: "fraudehelpdesk",
        label: "emergency.contact.fraudehelpdesk.label",
        description: "emergency.contact.fraudehelpdesk.description",
        kind: "web",
        href: "https://www.fraudehelpdesk.nl/",
        variant: "primary",
      },
      {
        id: "police-nl",
        label: "emergency.contact.policeNl.label",
        description: "emergency.contact.policeNl.description",
        kind: "web",
        href: "https://www.politie.nl/aangifte-of-melding-doen",
        variant: "primary",
      },
    ],
  },
  LU: {
    code: "LU",
    labelKey: "country.LU",
    alertSourceLabel: "GOVCERT.LU / BEE SECURE",
    trustedDomains: [
      "bee-secure.lu",
      "circl.lu",
      "govcert.lu",
      "guichet.public.lu",
      "myguichet.lu",
      "luxtrust.com",
      "post.lu",
      "spuerkeess.lu",
      "bgl.lu",
      "bil.com",
    ],
    brandKeywords: [
      "bee secure",
      "circl",
      "govcert",
      "guichet",
      "myguichet",
      "luxtrust",
      "post",
      "spuerkeess",
      "bgl",
      "bil",
    ],
    phone: {
      countryCode: "352",
      mobilePrefixes: ["6"],
      landlinePattern: /^[2-5]\d{7}$/,
      premiumPattern: null,
    },
    emergencyContacts: [
      {
        id: "bee-secure",
        label: "emergency.contact.beeSecure.label",
        description: "emergency.contact.beeSecure.description",
        kind: "web",
        href: "https://www.bee-secure.lu/",
        variant: "primary",
      },
      {
        id: "circl",
        label: "emergency.contact.circl.label",
        description: "emergency.contact.circl.description",
        kind: "web",
        href: "https://www.circl.lu/report/",
        variant: "secondary",
      },
      {
        id: "police-lu",
        label: "emergency.contact.policeLu.label",
        description: "emergency.contact.policeLu.description",
        kind: "web",
        href: "https://police.public.lu/",
        variant: "secondary",
      },
    ],
  },
};

export function getCountryProfile(country: CountryCode): CountryProfile {
  return countryProfiles[country];
}

export function getDefaultTrustedDomains(country: CountryCode): string[] {
  return getCountryProfile(country).trustedDomains;
}

export function getDefaultEmergencyContacts(country: CountryCode): EmergencyAction[] {
  return getCountryProfile(country).emergencyContacts;
}

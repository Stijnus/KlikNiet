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
  bankFraudLines: EmergencyAction[];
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

const COMMON_BENELUX_TRUSTED_DOMAINS = [
  // Banks, payments & digital identity
  "kbc.be",
  "kbc.com",
  "belfius.be",
  "belfius.com",
  "ing.be",
  "ing.nl",
  "ing.com",
  "bnpparibasfortis.be",
  "bnpparibas.com",
  "argenta.be",
  "beobank.be",
  "keytradebank.be",
  "itsme.be",
  "itsme-id.com",
  "bancontact.com",
  "payconiq.be",
  "payconiq.com",
  "rabobank.nl",
  "abnamro.nl",
  "snsbank.nl",
  "bunq.com",
  "knab.nl",
  "triodos.nl",
  "asnbank.nl",
  "regiobank.nl",
  "tikkie.me",
  "ideal.nl",
  "digid.nl",
  "luxtrust.com",
  "spuerkeess.lu",
  "bgl.lu",
  "bil.com",
  "raiffeisen.lu",
  "paypal.com",
  "visa.com",
  "mastercard.com",
  // Couriers, marketplaces & official government portals
  "bpost.be",
  "bpost.cloud",
  "postnl.nl",
  "postnl.be",
  "post.lu",
  "dhl.com",
  "dhl.be",
  "dhl.nl",
  "dhl.lu",
  "dpd.be",
  "dpd.nl",
  "dpd.lu",
  "dpd.com",
  "mondialrelay.be",
  "bol.com",
  "bol.be",
  "vinted.be",
  "vinted.nl",
  "vinted.com",
  "vinted.fr",
  "2dehands.be",
  "marktplaats.nl",
  "amazon.com.be",
  "amazon.nl",
  "amazon.com",
  "amazon.de",
  "amazon.fr",
  "safeonweb.be",
  "myminfin.be",
  "doccle.be",
  "csam.be",
  "myebox.be",
  "ebox.be",
  "cardstop.be",
  "belastingdienst.nl",
  "cjib.nl",
  "fraudehelpdesk.nl",
  "guichet.public.lu",
  "myguichet.lu",
  "govcert.lu",
  "bee-secure.lu",
];

function mergeTrustedDomains(specific: string[]): string[] {
  return [...new Set([...specific, ...COMMON_BENELUX_TRUSTED_DOMAINS])];
}

const countryProfiles: Record<CountryCode, CountryProfile> = {
  BE: {
    code: "BE",
    labelKey: "country.BE",
    alertSourceLabel: "Safeonweb / CCB / FSMA / BIPT / GBA",
    trustedDomains: mergeTrustedDomains([
      "safeonweb.be",
      "belgium.be",
      "myminfin.be",
      "financien.belgium.be",
      "fsma.be",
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
      "cardstop.be",
      "payconiq.be",
      "doccle.be",
      "csam.be",
      "myebox.be",
      "fluvius.be",
      "engie.be",
      "luminus.be",
      "proximus.be",
      "telenet.be",
      "orange.be",
      "cm.be",
      "solidaris.be",
      "helan.be",
      "politie.be",
      "ebox.be",
      "justitie.be",
      "dhl.com",
      "dpd.be",
      "dpd.com",
      "bol.com",
      "vinted.be",
      "vinted.com",
      "2dehands.be",
      "mondialrelay.be",
      "paypal.com",
      "visa.com",
      "mastercard.com",
    ]),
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
      "fod financien",
      "fsma",
      "doccle",
      "csam",
      "ebox",
      "fluvius",
      "engie",
      "luminus",
      "proximus",
      "telenet",
      "vinted",
      "2dehands",
      "cardstop",
      "payconiq",
      "dhl",
      "dpd",
      "mondialrelay",
      "bol",
      "christelijke mutualiteit",
      "cm.be",
      "solidaris",
      "helan",
    ],
    phone: {
      countryCode: "32",
      mobilePrefixes: ["4"],
      landlinePattern: /^[1-9]\d{7,8}$/,
      premiumPattern: /^(70|90)/,
    },
    emergencyContacts: [
      {
        id: "cardstop",
        label: "emergency.contact.cardstop.label",
        description: "emergency.contact.cardstop.description",
        kind: "phone",
        href: "tel:078170170",
        variant: "danger",
      },
      {
        id: "police",
        label: "emergency.contact.police.label",
        description: "emergency.contact.police.description",
        kind: "phone",
        href: "tel:101",
        variant: "primary",
      },
      {
        id: "safeonweb",
        label: "emergency.contact.safeonweb.label",
        description: "emergency.contact.safeonweb.description",
        kind: "web",
        href: "https://safeonweb.be/nl",
        variant: "secondary",
      },
      {
        id: "safeonweb-mail",
        label: "emergency.contact.safeonwebMail.label",
        description: "emergency.contact.safeonwebMail.description",
        kind: "web",
        href: "mailto:verdacht@safeonweb.be",
        variant: "secondary",
      },
    ],
    bankFraudLines: [
      {
        id: "bank-kbc",
        label: "emergency.bank.kbc.label",
        description: "emergency.bank.kbc.description",
        kind: "phone",
        href: "tel:016432000",
        variant: "secondary",
      },
      {
        id: "bank-belfius",
        label: "emergency.bank.belfius.label",
        description: "emergency.bank.belfius.description",
        kind: "phone",
        href: "tel:022224600",
        variant: "secondary",
      },
      {
        id: "bank-bnp",
        label: "emergency.bank.bnp.label",
        description: "emergency.bank.bnp.description",
        kind: "phone",
        href: "tel:024334380",
        variant: "secondary",
      },
      {
        id: "bank-ing",
        label: "emergency.bank.ing.label",
        description: "emergency.bank.ing.description",
        kind: "phone",
        href: "tel:024646060",
        variant: "secondary",
      },
      {
        id: "bank-argenta",
        label: "emergency.bank.argenta.label",
        description: "emergency.bank.argenta.description",
        kind: "phone",
        href: "tel:032855333",
        variant: "secondary",
      },
    ],
  },
  NL: {
    code: "NL",
    labelKey: "country.NL",
    alertSourceLabel: "AFM / Politie",
    trustedDomains: mergeTrustedDomains([
      "fraudehelpdesk.nl",
      "veiliginternetten.nl",
      "politie.nl",
      "rijksoverheid.nl",
      "mijn.overheid.nl",
      "digid.nl",
      "belastingdienst.nl",
      "cjib.nl",
      "postnl.nl",
      "marktplaats.nl",
      "rabobank.nl",
      "abnamro.nl",
      "ing.nl",
      "snsbank.nl",
      "tikkie.me",
      "ideal.nl",
      "kpn.com",
      "ziggo.nl",
      "odido.nl",
      "bunq.com",
      "knab.nl",
      "triodos.nl",
      "asnbank.nl",
      "regiobank.nl",
      "dhl.com",
      "dpd.nl",
      "dpd.com",
      "bol.com",
      "vinted.nl",
      "vinted.com",
      "paypal.com",
      "visa.com",
      "mastercard.com",
    ]),
    brandKeywords: [
      "fraudehelpdesk",
      "digid",
      "belastingdienst",
      "mijnoverheid",
      "cjib",
      "postnl",
      "marktplaats",
      "rabobank",
      "abn",
      "ing",
      "sns",
      "politie",
      "tikkie",
      "ideal",
      "kpn",
      "ziggo",
      "odido",
      "vinted",
      "dhl",
      "dpd",
      "bol",
      "bunq",
      "knab",
      "triodos",
      "asnbank",
      "regiobank",
    ],
    phone: {
      countryCode: "31",
      mobilePrefixes: ["6"],
      landlinePattern: /^[1-9]\d{8}$/,
      premiumPattern: /^90/,
    },
    emergencyContacts: [
      {
        id: "fraudehelpdesk-phone",
        label: "emergency.contact.fraudehelpdeskPhone.label",
        description: "emergency.contact.fraudehelpdeskPhone.description",
        kind: "phone",
        href: "tel:0887867372",
        variant: "danger",
      },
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
        variant: "secondary",
      },
    ],
    bankFraudLines: [],
  },
  LU: {
    code: "LU",
    labelKey: "country.LU",
    alertSourceLabel: "GOVCERT.LU / BEE SECURE",
    trustedDomains: mergeTrustedDomains([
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
      "payconiq.com",
      "cns.public.lu",
      "ccss.public.lu",
      "adem.public.lu",
      "enovos.lu",
      "tango.lu",
      "orange.lu",
      "raiffeisen.lu",
      "dhl.com",
      "dpd.lu",
      "dpd.com",
      "vinted.com",
      "vinted.fr",
      "paypal.com",
      "visa.com",
      "mastercard.com",
    ]),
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
      "payconiq",
      "cns",
      "ccss",
      "adem",
      "enovos",
      "tango",
      "raiffeisen",
    ],
    phone: {
      countryCode: "352",
      mobilePrefixes: ["6"],
      landlinePattern: /^[2-5]\d{7}$/,
      premiumPattern: null,
    },
    emergencyContacts: [
      {
        id: "cardstop-lu",
        label: "emergency.contact.cardstopLu.label",
        description: "emergency.contact.cardstopLu.description",
        kind: "phone",
        href: "tel:+352491010",
        variant: "danger",
      },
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
    bankFraudLines: [],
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

export function getAllBrandKeywords(): string[] {
  const keywords = new Set<string>(["bank", "visa", "mastercard", "paypal"]);
  for (const code of countryCodes) {
    for (const kw of countryProfiles[code].brandKeywords) {
      keywords.add(kw);
    }
  }
  return [...keywords];
}

export function getAllTrustedDomains(): string[] {
  const domains = new Set<string>(["paypal.com", "visa.com", "mastercard.com"]);
  for (const code of countryCodes) {
    for (const d of countryProfiles[code].trustedDomains) {
      domains.add(d);
    }
  }
  return [...domains];
}

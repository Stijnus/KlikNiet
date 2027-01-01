import type { CountryCode } from "../domain/country";
import type { SupportedLocale } from "../i18n/types";

export const exampleLink = "http://secure-login-belfius-verify.com";
export const examplePhoneNumber = "+44 7700 900123";
export const exampleMessage =
  "Dringend: uw Belfius rekening is tijdelijk geblokkeerd. Bevestig uw identiteit via http://secure-login-belfius-verify.com/verify anders wordt uw rekening permanent gesloten.";
export const exampleQrUrl = "http://secure-login-belfius-verify.com";

const EXAMPLE_LINKS: Record<CountryCode, string> = {
  BE: "https://belf1us-bevestig.pages.dev/login",
  NL: "https://digid-heractiveer.pages.dev/inloggen",
  LU: "https://luxtrust-verifier.pages.dev/login",
};

const EXAMPLE_PHONES: Record<CountryCode, string> = {
  BE: "+44 7700 900123",
  NL: "0900 1234",
  LU: "+44 7700 900123",
};

const EXAMPLE_MESSAGES: Record<CountryCode, Record<SupportedLocale, string>> = {
  BE: {
    nl: "Dringend: uw Belfius rekening is geblokkeerd. Bevestig uw identiteit via belfius-beveiliging.be/verify anders komt een koerier uw kaart ophalen.",
    fr: "Urgent : votre compte Belfius est bloqué. Envoyez votre mot de passe immédiatement via https://belfius-securite.pages.dev/verifier.",
    en: "Urgent: your Belfius account is blocked. Send your password immediately via https://belfius-verify.pages.dev/login.",
    de: "Dringend: Ihr Belfius-Konto ist gesperrt. Senden Sie sofort Ihr Passwort über https://belfius-entsperren.pages.dev/login.",
  },
  NL: {
    nl: "Dringend: uw DigiD-account verloopt vandaag. Bevestig uw gegevens via digid-bevestig.xyz/login om een openstaande boete te vermijden.",
    fr: "Urgent : votre compte DigiD expire aujourd'hui. Vérifiez immédiatement via https://digid-verifier.xyz/login.",
    en: "Urgent: your DigiD account expires today. Confirm your details via https://digid-verify.xyz/login to avoid a fine.",
    de: "Dringend: Ihr DigiD-Konto läuft heute ab. Bestätigen Sie sofort über https://digid-bestaetigen.xyz/login.",
  },
  LU: {
    nl: "Dringend: uw LuxTrust-toegang is geblokkeerd. Bevestig uw code via https://luxtrust-bevestig.pages.dev/login.",
    fr: "Urgent : votre accès LuxTrust est bloqué. Envoyez votre code immédiatement via https://luxtrust-verifier.pages.dev/login.",
    en: "Urgent: your LuxTrust access is blocked. Send your code immediately via https://luxtrust-verify.pages.dev/login.",
    de: "Dringend: Ihr LuxTrust-Zugang ist gesperrt. Senden Sie Ihren Code sofort über https://luxtrust-entsperren.pages.dev/login.",
  },
};

export function getExampleLink(country: CountryCode): string {
  return EXAMPLE_LINKS[country];
}

export function getExamplePhoneNumber(country: CountryCode): string {
  return EXAMPLE_PHONES[country];
}

export function getExampleMessage(country: CountryCode, locale: SupportedLocale): string {
  return EXAMPLE_MESSAGES[country][locale] ?? EXAMPLE_MESSAGES[country].nl;
}

export function getExampleQrUrl(country: CountryCode): string {
  return EXAMPLE_LINKS[country];
}

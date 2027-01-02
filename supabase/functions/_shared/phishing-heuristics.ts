import type { ParsedEmailHeaders } from "./email-parser.ts";
import type { IpReputationResult } from "./ip-reputation.ts";

const HIGH_RISK_RELAY_COUNTRIES = ["RU", "CN", "NG", "PK", "KP", "BY", "IR"];

export type RiskLevel = "low" | "caution" | "suspicious" | "high_risk";
export type SupportedLocale = "nl" | "fr" | "en" | "de";

export interface BackendReason {
  id: string;
  label: string;
  detail: string;
  severity: RiskLevel;
}

export interface BackendEvidence {
  label: string;
  value: string;
  highlighted?: boolean;
}

export interface BackendAction {
  id: string;
  label: string;
  detail: string;
  tone: "primary" | "secondary" | "danger";
}

export interface BackendScanResult {
  kind: "message" | "email-header";
  risk: RiskLevel;
  headline: string;
  summary: string;
  reasons: BackendReason[];
  recommendedActions: BackendAction[];
  evidence: BackendEvidence[];
  createdAt: string;
}

const RISK_ORDER: Record<RiskLevel, number> = {
  low: 0,
  caution: 1,
  suspicious: 2,
  high_risk: 3,
};

const URGENCY_KEYWORDS = [
  "dringend", "onmiddellijk", "geblokkeerd", "laatste kans", "verlopen", "deadline", "nu meteen",
  "urgent", "immediately", "blocked", "last chance", "expires",
  "immédiatement", "bloqué", "dernière chance", "expire",
  "sofort", "gesperrt", "letzte chance", "ablauf",
];

const CREDENTIAL_KEYWORDS = [
  "paswoord", "wachtwoord", "pincode", "pin code", "rekeningnummer", "kaartgegevens", "itsme-code", "itsme code",
  "beveiligingscode", "verificatiecode", "sms-code", "toegangscode",
  "password", "verification code", "card details",
  "mot de passe", "code de vérification", "code pin", "coordonnées bancaires",
  "passwort", "bestätigungscode", "kartendaten",
];

const ACTIVE_URGENCY_KEYWORDS = [
  "handel dringend", "direct actie", "nu meteen", "onmiddellijk", "laatste kans", "onverwijld",
  "immediately", "last chance", "act now", "immédiatement", "dernière chance", "sofort", "letzte chance",
];

const REQUEST_KEYWORDS = [
  "geef", "stuur", "deel", "voer", "vul", "koop", "maak over",
  "send", "share", "enter", "provide", "buy", "pay now",
  "envoyez", "partagez", "saisissez", "communiquez", "achetez", "payez",
  "senden", "teilen", "eingeben", "kaufen", "zahlen sie",
];

const NO_ACTION_PHRASES = [
  "geen actie nodig", "u hoeft niets te doen", "je hoeft niets te doen", "geen verdere actie",
  "no action needed", "no action required", "nothing to do",
  "aucune action requise", "vous n'avez rien à faire",
  "keine aktion erforderlich", "sie müssen nichts tun",
];

const OFFICIAL_CHANNEL_PHRASES = [
  "officiële nummer", "officiele nummer", "officiële app", "officiele app",
  "officiële website", "officiele website",
  "official number", "official app", "official website",
  "numéro officiel", "application officielle", "site officiel",
  "offizielle nummer", "offizielle app", "offizielle website",
];

const SAFETY_WARNING_CLAUSE_REGEXES = [
  /\b(?:deel|geef|stuur)\b.*\b(?:nooit|niet)\b|\b(?:nooit|niet)\b.*\b(?:delen|doorgeven|doorsturen|geven)\b/i,
  /\b(?:never|do\s+not|don't)\b.*\b(?:share|give|send|tell)\b|\b(?:share|give|send)\b.*\b(?:never|nobody|no\s+one)\b/i,
  /\bne\b.*\b(?:partagez|communiquez|donnez|envoyez)\b.*\b(?:jamais|pas)\b|\bjamais\b.*\b(?:partager|communiquer|donner)\b/i,
  /\b(?:teilen|geben|senden)\b.*\b(?:niemals|nie|nicht)\b|\b(?:niemals|nie|nicht)\b.*\b(?:teilen|weitergeben|senden)\b/i,
];

const FREEMAIL_DOMAINS = [
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
  "yahoo.com", "yahoo.fr", "yahoo.de", "icloud.com", "me.com", "proton.me", "protonmail.com",
  "gmx.com", "gmx.de", "gmx.net", "web.de", "mail.ru", "yandex.com", "yandex.ru",
  "aol.com", "tutanota.com", "tuta.io", "zoho.com",
];

const SHORT_BRAND_PREFIXES = [
  "my", "mijn", "mon", "mein", "login", "secure", "portal", "online",
  "client", "klant", "mobile", "mobiel", "auth", "service", "info", "app", "web",
];

const SHORT_BRAND_SUFFIXES = [
  "online", "bank", "banking", "pay", "payment", "app", "mobile", "mobiel", "touch",
  "live", "direct", "net", "web", "portal", "login", "signin", "auth", "secure",
  "security", "beveiliging", "veilig", "verify", "verificatie", "bevestig", "check",
  "controle", "update", "account", "card", "kaart", "pass", "code", "id", "client",
  "clients", "klant", "klanten", "service", "support", "help", "helpdesk", "info",
  "alert", "parcel", "pakket", "pakketten", "delivery", "levering", "express", "post",
  "track", "tracking", "colis", "livraison", "be", "nl", "lu", "eu", "com", "group",
  "fortis", "paribas", "amro", "belgie", "belgium", "nederland", "lux", "shop", "store",
  "order", "orders", "factuur", "invoice", "refund", "terugbetaling", "boete", "fine",
  "wallet", "plus", "pro", "business", "zakelijk", "prive", "private",
];

const PAYMENT_KEYWORDS = [
  "overschrijven", "overboeking", "betalen", "cadeaukaart", "gift card", "boete", "belasting",
  "terugstorten", "storting", "pay", "payment", "transfer money",
  "payer", "paiement", "carte cadeau", "virement", "bezahlen", "zahlung", "überweisen",
];

const WHATSAPP_IMPERSONATION_KEYWORDS = [
  "nieuw nummer", "telefoon stuk", "koppelcode", "8-cijferige code", "apparaat koppelen",
  "ghost pairing", "appareil associé", "nouveau numéro", "neue nummer", "new number",
  "hoi mam", "hoi pap", "hallo mama",
];

const BANK_HELPDESK_KEYWORDS = [
  "koerier", "kaart ophalen", "bankkaart ophalen", "kluisrekening", "veilige rekening",
  "fraudedienst", "nepagent", "bankhelpdesk", "coursier", "compte sécurisé", "sicheres konto",
];

const REMOTE_ACCESS_KEYWORDS = [
  "anydesk", "teamviewer", "rustdesk", "quickassist", "quick assist",
  "scherm delen", "contrôle à distance", "fernzugriff",
];

const BRAND_KEYWORDS = [
  "belfius", "kbc", "ing", "bnp paribas", "argenta", "beobank", "itsme", "bancontact",
  "bpost", "postnl", "dhl", "digid", "luxtrust", "politie", "justitie", "myminfin", "doccle", "ebox",
];

const TRUSTED_DOMAINS = [
  "belfius.be", "belfius.com", "kbc.be", "kbc.com", "ing.be", "ing.com",
  "bnpparibasfortis.be", "bnpparibas.com", "argenta.be", "beobank.be",
  "itsme.be", "itsme-id.com", "bancontact.com", "payconiq.be", "payconiq.com",
  "bpost.be", "bpost.cloud", "safeonweb.be", "myminfin.be", "doccle.be",
  "ebox.be", "politie.be", "justitie.be", "dhl.com", "dhl.be", "dhl.nl", "dhl.lu",
  "dpd.com", "dpd.be", "dpd.nl", "dpd.lu", "paypal.com",
  "bol.com", "bol.be", "vinted.be", "vinted.nl", "vinted.com", "vinted.fr",
  "2dehands.be", "marktplaats.nl", "mondialrelay.be",
  "visa.com", "mastercard.com",
  "ing.nl", "rabobank.nl", "abnamro.nl", "digid.nl", "postnl.nl", "postnl.be", "politie.nl",
  "luxtrust.com", "luxtrust.lu", "spuerkeess.lu", "bgl.lu", "bil.com", "govcert.lu",
];

const MULTI_PART_TLDS = ["co.uk", "org.uk", "net.uk", "com.au", "co.za", "co.jp", "com.br"];

const SHORTENER_DOMAINS = ["bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "shorturl.at"];
const SUSPICIOUS_TLDS = [".xyz", ".top", ".click", ".cfd", ".sbs", ".icu", ".vip", ".buzz", ".zip", ".mov"];

const URL_REGEX = /https?:\/\/[^\s)<>"'\]]+|www\.[^\s)<>"'\]]+/gi;

function containsAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "u").test(lower);
  });
}

function isSafetyWarningClause(clause: string): boolean {
  return SAFETY_WARNING_CLAUSE_REGEXES.some((regex) => regex.test(clause));
}

// A warning must not mask an extra request in the same sentence, e.g.
// "Deel deze code nooit met iemand, maar stuur hem wel naar mij."
const SAFETY_WARNING_SEGMENT_SPLIT_REGEX =
  /[.!?\n;,]+|\b(?:maar|but|mais|aber|echter|however|toutefois|jedoch|and|en|et|und)\b/iu;
const NEGATED_LIST_CONTINUATION_REGEX = /^(?:or|of|ou|oder|nor|noch)\b/iu;

function stripSafetyWarningClauses(text: string): string {
  const actionable: string[] = [];
  for (const clause of text.split(/[.!?\n;]+/)) {
    if (!clause.trim()) continue;
    if (!isSafetyWarningClause(clause)) {
      actionable.push(clause);
      continue;
    }
    for (const segment of clause.split(SAFETY_WARNING_SEGMENT_SPLIT_REGEX)) {
      const trimmed = segment.trim();
      if (!trimmed || NEGATED_LIST_CONTINUATION_REGEX.test(trimmed)) continue;
      if (!isSafetyWarningClause(trimmed)) {
        actionable.push(trimmed);
      }
    }
  }
  return actionable.join(" ");
}

function hasDomainInList(domain: string, list: string[]): boolean {
  const normalized = domain.toLowerCase().replace(/\.$/, "");
  return list.some((entry) => normalized === entry || normalized.endsWith(`.${entry}`));
}

function matchesShortBrandToken(token: string, kw: string): boolean {
  if (token === kw) return true;
  if (token.startsWith(kw) && SHORT_BRAND_SUFFIXES.includes(token.slice(kw.length))) return true;
  if (token.endsWith(kw) && SHORT_BRAND_PREFIXES.includes(token.slice(0, token.length - kw.length))) return true;
  for (const prefix of SHORT_BRAND_PREFIXES) {
    if (!token.startsWith(prefix)) continue;
    const afterPrefix = token.slice(prefix.length);
    if (afterPrefix === kw) return true;
    if (afterPrefix.startsWith(kw) && SHORT_BRAND_SUFFIXES.includes(afterPrefix.slice(kw.length))) return true;
  }
  return false;
}

function hasBrandSpoofInHost(host: string): boolean {
  if (isTrustedDomain(host)) return false;
  const parts = host.toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
  const withoutTld = parts.length > 1 ? parts.slice(0, -1).join(".") : host.toLowerCase();
  const hostTokens = withoutTld.split(/[.-]+/).filter(Boolean);
  return BRAND_KEYWORDS.some((kw) => {
    const compact = kw.replace(/\s+/g, "");
    if (compact.length < 3) return false;
    if (compact.length <= 4) return hostTokens.some((token) => matchesShortBrandToken(token, compact));
    return withoutTld.includes(compact);
  });
}

function isTrustedDomain(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  return TRUSTED_DOMAINS.some((td) => host === td || host.endsWith(`.${td}`));
}

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(URL_REGEX) ?? [];
  return [...new Set(matches.map((u) => u.replace(/[.,;:!?)"'>\]]+$/, "")))];
}

export function detectLanguageFromText(text: string): SupportedLocale {
  if (containsAny(text, ["bonjour", "merci", "compte", "veuillez", "votre", "bloqué", "paiement", "nouveau numéro"])) return "fr";
  if (containsAny(text, ["bitte", "sofort", "konto", "ihre", "zahlung", "gesperrt", "passwort", "neue nummer"])) return "de";
  if (containsAny(text, ["urgent", "please", "your account", "click here", "password", "blocked", "payment", "new number"]) &&
      !containsAny(text, ["uw", "je", "dringend", "rekening", "pincode", "overschrijven", "hoi mam"])) {
    return "en";
  }
  return "nl";
}

function deriveRisk(reasons: BackendReason[]): RiskLevel {
  if (reasons.some((r) => r.severity === "high_risk")) return "high_risk";
  const suspiciousCount = reasons.filter((r) => r.severity === "suspicious").length;
  if (suspiciousCount >= 2) return "high_risk";
  if (suspiciousCount === 1) return "suspicious";
  if (reasons.some((r) => r.severity === "caution")) return "caution";
  return "low";
}

function rootDomain(domain: string): string {
  const normalized = domain.toLowerCase().replace(/\.$/, "");
  const parts = normalized.split(".");
  if (parts.length <= 2) return normalized;
  for (const tld of MULTI_PART_TLDS) {
    if (normalized.endsWith(`.${tld}`)) {
      return parts.slice(-(tld.split(".").length + 1)).join(".");
    }
  }
  return parts.slice(-2).join(".");
}

function headlineFor(risk: RiskLevel, locale: SupportedLocale): string {
  const map: Record<SupportedLocale, Record<RiskLevel, string>> = {
    nl: {
      low: "Geen directe phishingkenmerken gevonden",
      caution: "Wees voorzichtig met dit bericht",
      suspicious: "Dit bericht vertoont verdachte signalen",
      high_risk: "Hoog risico: vermoedelijk phishing",
    },
    en: {
      low: "No direct phishing indicators found",
      caution: "Be cautious with this message",
      suspicious: "This message shows suspicious signals",
      high_risk: "High risk: likely phishing",
    },
    fr: {
      low: "Aucun signe direct de phishing détecté",
      caution: "Soyez prudent avec ce message",
      suspicious: "Ce message présente des signaux suspects",
      high_risk: "Risque élevé : phishing probable",
    },
    de: {
      low: "Keine direkten Phishing-Anzeichen gefunden",
      caution: "Vorsicht bei dieser Nachricht",
      suspicious: "Diese Nachricht zeigt verdächtige Signale",
      high_risk: "Hohes Risiko: wahrscheinliches Phishing",
    },
  };
  return map[locale][risk];
}

function summaryFor(risk: RiskLevel, locale: SupportedLocale): string {
  const low: Record<SupportedLocale, string> = {
    nl: "KlikNiet vond geen duidelijke alarmsignalen. Blijf altijd oplettend bij onverwachte verzoeken.",
    en: "KlikNiet did not find clear warning signs. Still remain cautious with unexpected requests.",
    fr: "KlikNiet n'a pas trouvé de signaux d'alerte évidents. Restez vigilant face aux demandes inattendues.",
    de: "KlikNiet hat keine eindeutigen Warnsignale gefunden. Bleibe bei unerwarteten Anfragen vorsichtig.",
  };
  const nonLow: Record<SupportedLocale, string> = {
    nl: "Klik niet op links, deel geen codes en verifieer rechtstreeks via de officiële app of website.",
    en: "Do not click links, do not share codes, and verify directly via the official app or website.",
    fr: "Ne cliquez pas sur les liens, ne partagez aucun code et vérifiez via l'application officielle.",
    de: "Klicke nicht auf Links, teile keine Codes und prüfe direkt in der offiziellen App.",
  };
  return risk === "low" ? low[locale] : nonLow[locale];
}

function buildActions(risk: RiskLevel, locale: SupportedLocale): BackendAction[] {
  if (risk === "high_risk") {
    return [
      {
        id: "stop",
        label: locale === "fr" ? "Ne cliquez et ne payez pas" : locale === "en" ? "Do not click or pay" : locale === "de" ? "Nicht klicken oder zahlen" : "Klik en betaal niet",
        detail: locale === "fr" ? "Bloquez l'expéditeur. En cas de doute bancaire, appelez Card Stop (078 170 170)." : locale === "en" ? "Block the sender. If banking details were shared, call Card Stop (078 170 170)." : locale === "de" ? "Blockiere den Absender. Bei Bankdaten sofort Card Stop (078 170 170) anrufen." : "Blokkeer de afzender. Heb je gegevens gedeeld? Bel meteen Card Stop (078 170 170).",
        tone: "danger",
      },
    ];
  }
  return [
    {
      id: "verify",
      label: locale === "fr" ? "Vérifiez via le canal officiel" : locale === "en" ? "Verify via the official channel" : locale === "de" ? "Über offiziellen Kanal prüfen" : "Controleer via het officiële kanaal",
      detail: locale === "fr" ? "Contactez l'organisation via son application ou site officiel." : locale === "en" ? "Contact the organisation directly via its official app or website." : locale === "de" ? "Kontaktiere die Organisation direkt über ihre offizielle App oder Website." : "Open zelf de officiële app of website in plaats van op een link te klikken.",
      tone: "secondary",
    },
  ];
}

export function analyzeTextPhishing(
  text: string,
  channel: "message" | "email-header",
  headers?: ParsedEmailHeaders | null,
  forcedLocale?: SupportedLocale,
  ipReputation?: IpReputationResult | null,
): BackendScanResult {
  const locale = forcedLocale ?? detectLanguageFromText(text);
  const reasons: BackendReason[] = [];
  const urls = extractUrlsFromText(text);

  if (headers) {
    if (headers.dmarc === "fail") {
      reasons.push({
        id: "email-dmarc-fail",
        label: "DMARC failed",
        detail: "DMARC verification failed — sender domain may be spoofed.",
        severity: "high_risk",
      });
    }
    if (headers.spf === "fail") {
      reasons.push({
        id: "email-spf-fail",
        label: "SPF failed",
        detail: "Sending server is not authorized for this domain.",
        severity: "suspicious",
      });
    }
    if (headers.dkim === "fail") {
      reasons.push({
        id: "email-dkim-fail",
        label: "DKIM failed",
        detail: "Digital signature did not verify.",
        severity: "suspicious",
      });
    }
    if (
      headers.replyToDomain &&
      headers.fromDomain &&
      rootDomain(headers.replyToDomain) !== rootDomain(headers.fromDomain)
    ) {
      const replyLower = headers.replyToDomain.toLowerCase().replace(/\.$/, "");
      const noAuth = [headers.spf, headers.dkim, headers.dmarc].every((v) => v === null || v === "none");
      const hasAuthFail = headers.dmarc === "fail" || headers.spf === "fail" || headers.dkim === "fail";
      const replyToHighRisk =
        hasDomainInList(replyLower, FREEMAIL_DOMAINS) ||
        SUSPICIOUS_TLDS.some((tld) => replyLower.endsWith(tld)) ||
        (isTrustedDomain(headers.fromDomain) && !isTrustedDomain(replyLower)) ||
        hasBrandSpoofInHost(replyLower) ||
        hasAuthFail ||
        noAuth;
      reasons.push({
        id: "email-replyto-mismatch",
        label: "Reply-To mismatch",
        detail: `From ${headers.fromDomain} but Reply-To ${headers.replyToDomain}.`,
        severity: replyToHighRisk ? "high_risk" : "caution",
      });
    }
    if (headers.fromDisplayName && headers.fromDomain && !isTrustedDomain(headers.fromDomain)) {
      if (containsAny(headers.fromDisplayName, BRAND_KEYWORDS)) {
        reasons.push({
          id: "email-displayname-spoof",
          label: "Brand display-name spoof",
          detail: `Display name "${headers.fromDisplayName}" does not match ${headers.fromDomain}.`,
          severity: "high_risk",
        });
      }
    }
  }

  const hasUntrustedUrl = urls.some((rawUrl) => {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    try {
      return !isTrustedDomain(new URL(normalized).hostname.toLowerCase());
    } catch {
      return false;
    }
  });

  const nonWarningText = stripSafetyWarningClauses(text);
  const hasActiveRequest = containsAny(nonWarningText, REQUEST_KEYWORDS);
  const urgency = containsAny(text, URGENCY_KEYWORDS);
  const credentials = containsAny(text, CREDENTIAL_KEYWORDS);
  const payment = containsAny(text, PAYMENT_KEYWORDS);
  const whatsappImpersonation = containsAny(text, WHATSAPP_IMPERSONATION_KEYWORDS);
  const bankHelpdesk = containsAny(text, BANK_HELPDESK_KEYWORDS);
  const remoteAccess = containsAny(text, REMOTE_ACCESS_KEYWORDS);
  const brandMention = containsAny(text, BRAND_KEYWORDS);
  const hasHardScamSignal = whatsappImpersonation || bankHelpdesk || remoteAccess;
  const isBenignOtpNotice =
    text.split(/[.!?\n;]+/).some((clause) => isSafetyWarningClause(clause)) &&
    !hasActiveRequest &&
    !hasUntrustedUrl &&
    !hasHardScamSignal;
  const isNoActionNotice =
    containsAny(text, NO_ACTION_PHRASES) &&
    !hasActiveRequest &&
    !hasUntrustedUrl &&
    !hasHardScamSignal;
  const isOfficialChannelDirection =
    containsAny(text, OFFICIAL_CHANNEL_PHRASES) &&
    !hasActiveRequest &&
    !hasUntrustedUrl &&
    !hasHardScamSignal;
  const hasActiveUrgencyPressure =
    containsAny(text, ACTIVE_URGENCY_KEYWORDS) ||
    hasActiveRequest ||
    hasUntrustedUrl ||
    hasHardScamSignal;

  if (urgency && !isNoActionNotice && !isBenignOtpNotice) {
    reasons.push({
      id: "urgency_language",
      label: locale === "nl" ? "Tijdsdruk of dreiging" : locale === "fr" ? "Pression ou urgence" : locale === "de" ? "Zeitdruck oder Drohung" : "Urgency language",
      detail: locale === "nl" ? "Het bericht zet druk om meteen te handelen." : "The message creates pressure to act immediately.",
      severity: !isOfficialChannelDirection && hasActiveUrgencyPressure ? "suspicious" : "caution",
    });
  }
  if (credentials && !isBenignOtpNotice) {
    const requested = hasActiveRequest || (hasActiveUrgencyPressure && !isOfficialChannelDirection && !isNoActionNotice);
    reasons.push({
      id: "credential_request",
      label: locale === "nl" ? "Vraag naar codes of gegevens" : "Credential or code request",
      detail: locale === "nl" ? "Vraagt om wachtwoord, pincode of verificatiecode." : "Requests sensitive credentials or verification codes.",
      severity: requested ? "high_risk" : "caution",
    });
  }
  if (payment) {
    const requested = hasActiveRequest || (hasActiveUrgencyPressure && !isOfficialChannelDirection && !isNoActionNotice && !isBenignOtpNotice);
    reasons.push({
      id: "payment_pressure",
      label: locale === "nl" ? "Betaalverzoek of overschrijving" : "Payment request",
      detail: locale === "nl" ? "Vraagt om een betaling, boete of cadeaukaart." : "Requests money transfer, fee, or gift card.",
      severity: requested || whatsappImpersonation || hasUntrustedUrl ? "high_risk" : "caution",
    });
  }
  if (whatsappImpersonation) {
    reasons.push({
      id: "whatsapp_takeover_or_impersonation",
      label: locale === "nl" ? "Mogelijke WhatsApp-impersonatie" : "Possible WhatsApp impersonation",
      detail: locale === "nl" ? "Patroon van 'nieuw nummer' of accountovername." : "Matches known 'new number' or account-takeover patterns.",
      severity: payment || credentials || urgency || hasUntrustedUrl ? "high_risk" : "suspicious",
    });
  }
  if (bankHelpdesk) {
    reasons.push({
      id: "bank_helpdesk_or_courier",
      label: locale === "nl" ? "Valse bankhelpdesk of koerier" : "Fake bank helpdesk or courier",
      detail: locale === "nl" ? "Echte banken halen nooit je kaart op en vragen geen kluisrekening." : "Real banks never collect cards or ask for a 'safe account'.",
      severity: "high_risk",
    });
  }
  if (remoteAccess) {
    reasons.push({
      id: "remote_access_scam",
      label: locale === "nl" ? "Vraag om schermovername" : "Remote access tool mentioned",
      detail: locale === "nl" ? "Hulp op afstand (AnyDesk/TeamViewer) wordt vaak misbruikt door oplichters." : "Remote access apps are frequently abused in scams.",
      severity: "high_risk",
    });
  }
  if (brandMention && hasUntrustedUrl && !isNoActionNotice && !isBenignOtpNotice && !isOfficialChannelDirection) {
    reasons.push({
      id: "brand_impersonation",
      label: locale === "nl" ? "Bekend merk met link" : "Known brand with link",
      detail: locale === "nl" ? "Controleer extra goed of de link echt bij de organisatie hoort." : "Verify that the link genuinely belongs to the mentioned brand.",
      severity: "caution",
    });
  }

  for (const rawUrl of urls.slice(0, 5)) {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let host = "";
    try {
      host = new URL(normalized).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (isTrustedDomain(host)) continue;
    const hasBrandSpoof = hasBrandSpoofInHost(host);
    if (SHORTENER_DOMAINS.some((s) => host === s || host.endsWith(`.${s}`))) {
      reasons.push({
        id: "shortener_url",
        label: locale === "nl" ? "Verkorte link" : "Shortened URL",
        detail: `${host} hides the real destination.`,
        severity: "suspicious",
      });
    } else if (SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld))) {
      reasons.push({
        id: "suspicious_tld",
        label: locale === "nl" ? "Verdachte domeinextensie" : "Suspicious domain extension",
        detail: `${host} uses a high-abuse top-level domain.`,
        severity: brandMention ? "high_risk" : "suspicious",
      });
    } else if (hasBrandSpoof) {
      reasons.push({
        id: "brand_spoof_url",
        label: locale === "nl" ? "Valse merklink" : "Lookalike brand domain",
        detail: `${host} contains a trusted brand name on an unofficial domain.`,
        severity: "high_risk",
      });
    }
  }

  let ipEvidence: BackendEvidence | null = null;
  if (ipReputation && !ipReputation.error) {
    if (ipReputation.countryCode && HIGH_RISK_RELAY_COUNTRIES.includes(ipReputation.countryCode)) {
      reasons.push({
        id: "email-suspicious-relay",
        label: "Suspicious relay country",
        detail: `Relayed via ${ipReputation.countryCode}.`,
        severity: "caution",
      });
    }

    const isBenignRiot = ipReputation.greyNoiseRiot && ipReputation.greyNoiseClassification === "benign";
    if (!isBenignRiot) {
      if (
        (ipReputation.fraudScore ?? 0) >= 85 ||
        (ipReputation.abuseConfidenceScore ?? 0) >= 75 ||
        ipReputation.greyNoiseClassification === "malicious" ||
        ipReputation.isBlacklisted
      ) {
        reasons.push({
          id: "ip-reputation-dangerous",
          label: "High-risk sending IP",
          detail: "Reputation checks flagged the sending server for abuse, fraud, or malicious activity.",
          severity: "high_risk",
        });
      } else if (
        (ipReputation.fraudScore ?? 0) >= 65 ||
        (ipReputation.abuseConfidenceScore ?? 0) >= 40 ||
        ipReputation.isTor
      ) {
        reasons.push({
          id: "ip-reputation-suspicious",
          label: "Suspicious sending IP",
          detail: "Reputation checks reported elevated abuse risk or Tor routing for the sending server.",
          severity: "suspicious",
        });
      } else if (
        ipReputation.isProxy ||
        ipReputation.isVpn ||
        (ipReputation.fraudScore ?? 0) >= 50 ||
        (ipReputation.abuseConfidenceScore ?? 0) >= 20
      ) {
        reasons.push({
          id: "ip-reputation-proxy",
          label: "Proxy or VPN relay",
          detail: "The sending server appears to use a proxy, VPN, or moderately risky IP range.",
          severity: "caution",
        });
      }
    }

    // Never include the raw IP address in persisted/returned evidence.
    const parts: string[] = [];
    if (ipReputation.countryCode) parts.push(ipReputation.countryCode);
    if (ipReputation.fraudScore !== null) parts.push(`score ${ipReputation.fraudScore}/100`);
    if (ipReputation.abuseConfidenceScore !== null) parts.push(`abuse ${ipReputation.abuseConfidenceScore}%`);
    if (ipReputation.isTor) parts.push("Tor");
    else if (ipReputation.isVpn) parts.push("VPN");
    else if (ipReputation.isProxy) parts.push("Proxy");
    if (ipReputation.isBlacklisted) parts.push("blacklisted");
    if (ipReputation.greyNoiseClassification === "malicious") parts.push("malicious");

    if (parts.length > 0) {
      ipEvidence = {
        label: "Relay reputation",
        value: parts.join(" · "),
        highlighted:
          !isBenignRiot &&
          ((ipReputation.fraudScore ?? 0) >= 65 ||
            (ipReputation.abuseConfidenceScore ?? 0) >= 40 ||
            ipReputation.isTor ||
            ipReputation.isBlacklisted ||
            ipReputation.greyNoiseClassification === "malicious"),
      };
    }
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral_message",
      label: locale === "nl" ? "Geen directe waarschuwingen" : "No direct warnings",
      detail: locale === "nl" ? "Geen bekende phishingpatronen herkend." : "No known phishing patterns detected.",
      severity: "low",
    });
  }

  const risk = deriveRisk(reasons);
  const evidence: BackendEvidence[] = [];
  if (headers) {
    evidence.push({ label: "SPF", value: headers.spf ?? "unknown", highlighted: headers.spf === "fail" });
    evidence.push({ label: "DKIM", value: headers.dkim ?? "unknown", highlighted: headers.dkim === "fail" });
    evidence.push({ label: "DMARC", value: headers.dmarc ?? "unknown", highlighted: headers.dmarc === "fail" });
    evidence.push({ label: "From", value: headers.fromDomain ?? "unknown" });
  }
  if (ipEvidence) {
    evidence.push(ipEvidence);
  }
  evidence.push({ label: "Links", value: String(urls.length) });

  reasons.sort((a, b) => RISK_ORDER[b.severity] - RISK_ORDER[a.severity]);

  return {
    kind: channel,
    risk,
    headline: headlineFor(risk, locale),
    summary: summaryFor(risk, locale),
    reasons,
    recommendedActions: buildActions(risk, locale),
    evidence,
    createdAt: new Date().toISOString(),
  };
}

export function formatWhatsAppVerdictReply(result: BackendScanResult, locale: SupportedLocale): string {
  const badge: Record<RiskLevel, string> = {
    low: "✅",
    caution: "⚠️",
    suspicious: "🟠",
    high_risk: "🚨",
  };
  const topReasons = result.reasons
    .slice(0, 3)
    .map((r) => `• ${r.label}`)
    .join("\n");
  const emergencyNote = result.risk === "high_risk"
    ? locale === "fr"
      ? "\n\nDonnées partagées ? Appelez Card Stop : 078 170 170."
      : locale === "en"
        ? "\n\nShared bank details? Call Card Stop: 078 170 170."
        : locale === "de"
          ? "\n\nBankdaten geteilt? Rufe Card Stop an: 078 170 170."
          : "\n\nGegevens gedeeld? Bel meteen Card Stop: 078 170 170."
    : "";
  return `${badge[result.risk]} *KlikNiet*\n*${result.headline}*\n\n${result.summary}\n\n${topReasons}${emergencyNote}`;
}

import type { AppFeatureFlags } from "../domain/config";
import type { EvidenceItem, ScanReason } from "../domain/scan";
import { t } from "../i18n/index";

export interface IpReputationResponse {
  ip: string;
  providersUsed: string[];
  fraudScore: number | null;
  abuseConfidenceScore: number | null;
  abuseReports: number | null;
  isProxy: boolean;
  isVpn: boolean;
  isTor: boolean;
  isBlacklisted: boolean;
  greyNoiseClassification: "benign" | "malicious" | "unknown" | null;
  greyNoiseNoise: boolean;
  greyNoiseRiot: boolean;
  countryCode: string | null;
  isp: string | null;
  error: string | null;
}

function emptyIpReputation(ip: string, error: string): IpReputationResponse {
  return {
    ip,
    providersUsed: [],
    fraudScore: null,
    abuseConfidenceScore: null,
    abuseReports: null,
    isProxy: false,
    isVpn: false,
    isTor: false,
    isBlacklisted: false,
    greyNoiseClassification: null,
    greyNoiseNoise: false,
    greyNoiseRiot: false,
    countryCode: null,
    isp: null,
    error,
  };
}

function normalizeIpLiteral(ip: string): string {
  return ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = normalizeIpLiteral(ip);
  if (normalized.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(normalized.slice(7));
  }

  const ipv4 = normalized.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    const c = Number(ipv4[3]);
    const d = Number(ipv4[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;
    return (
      a === 0 ||
      a === 10 ||
      (a === 100 && b >= 64 && b <= 127) ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }

  if (normalized.includes(":")) {
    return (
      normalized === "::" ||
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb") ||
      normalized.startsWith("ff")
    );
  }

  return false;
}

export function isPublicIpLiteral(hostname: string): boolean {
  const normalized = normalizeIpLiteral(hostname);
  if (!normalized || normalized.length > 45) return false;

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized)) {
    const octets = normalized.split(".");
    const valid = octets.every((part) => {
      if (part.length > 1 && part.startsWith("0")) return false;
      const n = Number(part);
      return Number.isInteger(n) && n >= 0 && n <= 255;
    });
    return valid && !isPrivateOrReservedIp(normalized);
  }

  if (normalized.includes(":")) {
    if (normalized.startsWith("::ffff:")) {
      const rest = normalized.slice(7);
      if (rest.includes(".")) {
        return isPublicIpLiteral(rest);
      }
    }
    if (!/^[0-9a-f:]+$/.test(normalized)) return false;
    if (normalized.includes(":::")) return false;
    const doubleColonMatches = normalized.match(/::/g);
    if (doubleColonMatches && doubleColonMatches.length > 1) return false;
    const colons = (normalized.match(/:/g) ?? []).length;
    if (colons < 2) return false;
    const groups = normalized.split(":").filter((g) => g.length > 0);
    if (!doubleColonMatches && groups.length !== 8) return false;
    if (doubleColonMatches && groups.length > 7) return false;
    if (!groups.every((g) => g.length <= 4)) return false;
    return !isPrivateOrReservedIp(normalized);
  }

  return false;
}

export async function fetchIpReputation(
  ip: string,
  featureFlags?: AppFeatureFlags,
): Promise<IpReputationResponse> {
  const normalized = normalizeIpLiteral(ip);
  if (featureFlags?.enableIpReputation === false) {
    return emptyIpReputation(normalized, "ip_reputation_disabled");
  }

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return emptyIpReputation(normalized, "ip_reputation_unavailable");
  }

  if (!isPublicIpLiteral(normalized)) {
    return emptyIpReputation(normalized, "private_ip");
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("ip-reputation", {
      body: { ip: normalized },
    });

    if (error || !data) {
      return emptyIpReputation(normalized, "ip_reputation_unavailable");
    }

    return data as IpReputationResponse;
  } catch {
    return emptyIpReputation(normalized, "ip_reputation_unavailable");
  }
}

export function buildIpReputationReasons(
  response: IpReputationResponse,
  context: "email" | "link",
): ScanReason[] {
  if (response.error) {
    return [];
  }

  if (response.greyNoiseRiot && response.greyNoiseClassification === "benign") {
    return [];
  }

  const fraudScore = response.fraudScore ?? 0;
  const abuseScore = response.abuseConfidenceScore ?? 0;

  if (
    fraudScore >= 85 ||
    abuseScore >= 75 ||
    response.greyNoiseClassification === "malicious" ||
    response.isBlacklisted
  ) {
    return [
      {
        id: "ip-reputation-dangerous",
        label: t("ipReputation.reason.dangerous.label"),
        detail: t(
          context === "email"
            ? "ipReputation.reason.dangerous.detail.email"
            : "ipReputation.reason.dangerous.detail.link",
        ),
        severity: "high_risk",
      },
    ];
  }

  if (fraudScore >= 65 || abuseScore >= 40 || response.isTor) {
    return [
      {
        id: "ip-reputation-suspicious",
        label: t("ipReputation.reason.suspicious.label"),
        detail: t(
          context === "email"
            ? "ipReputation.reason.suspicious.detail.email"
            : "ipReputation.reason.suspicious.detail.link",
        ),
        severity: "suspicious",
      },
    ];
  }

  if (response.isProxy || response.isVpn || fraudScore >= 50 || abuseScore >= 20) {
    return [
      {
        id: "ip-reputation-proxy",
        label: t("ipReputation.reason.proxy.label"),
        detail: t(
          context === "email"
            ? "ipReputation.reason.proxy.detail.email"
            : "ipReputation.reason.proxy.detail.link",
        ),
        severity: "caution",
      },
    ];
  }

  return [];
}

export function buildIpReputationEvidence(response: IpReputationResponse): EvidenceItem | null {
  if (response.error) {
    return null;
  }

  const parts: string[] = [];
  if (response.fraudScore !== null) {
    parts.push(t("ipReputation.evidence.score", { score: response.fraudScore }));
  }
  if (response.abuseConfidenceScore !== null) {
    parts.push(t("ipReputation.evidence.abuse", { score: response.abuseConfidenceScore }));
  }
  if (response.isTor) {
    parts.push(t("ipReputation.evidence.tor"));
  } else if (response.isVpn) {
    parts.push(t("ipReputation.evidence.vpn"));
  } else if (response.isProxy) {
    parts.push(t("ipReputation.evidence.proxy"));
  }
  if (response.isBlacklisted) {
    parts.push(t("ipReputation.evidence.blacklisted"));
  }
  if (response.greyNoiseClassification === "malicious") {
    parts.push(t("ipReputation.evidence.malicious"));
  }
  if (response.countryCode) {
    parts.push(response.countryCode);
  }

  if (parts.length === 0) {
    if (response.providersUsed.length === 0) {
      return null;
    }
    return {
      label: t("ipReputation.evidence.label"),
      value: t("ipReputation.evidence.clean"),
      highlighted: false,
    };
  }

  const isBenignRiot = response.greyNoiseRiot && response.greyNoiseClassification === "benign";
  const highlighted =
    !isBenignRiot &&
    ((response.fraudScore ?? 0) >= 65 ||
      (response.abuseConfidenceScore ?? 0) >= 40 ||
      response.isTor ||
      response.isBlacklisted ||
      response.greyNoiseClassification === "malicious");

  return {
    label: t("ipReputation.evidence.label"),
    value: parts.join(" · "),
    highlighted,
  };
}

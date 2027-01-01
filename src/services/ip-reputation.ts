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

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const nums: number[] = [];
  for (const part of [m[1], m[2], m[3], m[4]]) {
    if (part.length > 1 && part.startsWith("0")) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isPrivateIpv4Octets(a: number, b: number, c: number): boolean {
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

function parseIpv6Groups(raw: string): number[] | null {
  const normalized = normalizeIpLiteral(raw);
  if (!normalized || normalized.length > 45 || !normalized.includes(":")) return null;
  if (normalized.includes(":::")) return null;
  if ((normalized.startsWith(":") && !normalized.startsWith("::")) ||
      (normalized.endsWith(":") && !normalized.endsWith("::"))) {
    return null;
  }
  const dblParts = normalized.split("::");
  if (dblParts.length > 2) return null;
  const parseSide = (side: string, allowIpv4Tail: boolean): number[] | null => {
    if (!side) return [];
    const tokens = side.split(":");
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (!token) return null;
      if (allowIpv4Tail && i === tokens.length - 1 && token.includes(".")) {
        const octets = parseIpv4Octets(token);
        if (!octets) return null;
        out.push((octets[0] << 8) | octets[1]);
        out.push((octets[2] << 8) | octets[3]);
        continue;
      }
      if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
      out.push(Number.parseInt(token, 16));
    }
    return out;
  };
  if (dblParts.length === 1) {
    const groups = parseSide(dblParts[0], true);
    return groups && groups.length === 8 ? groups : null;
  }
  const left = parseSide(dblParts[0], false);
  const right = parseSide(dblParts[1], true);
  if (!left || !right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = normalizeIpLiteral(ip);
  const v4 = parseIpv4Octets(normalized);
  if (v4) {
    return isPrivateIpv4Octets(v4[0], v4[1], v4[2]);
  }

  if (normalized.includes(":")) {
    const g = parseIpv6Groups(normalized);
    if (!g) return true;
    const isZeroPrefix = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;
    if (isZeroPrefix && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    if (isZeroPrefix && g[5] === 0xffff) {
      return isPrivateIpv4Octets((g[6] >> 8) & 0xff, g[6] & 0xff, (g[7] >> 8) & 0xff);
    }
    if (isZeroPrefix && g[5] === 0) return true;
    if (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) return true;
    if ((g[0] & 0xfe00) === 0xfc00) return true;
    if ((g[0] & 0xffc0) === 0xfe80) return true;
    if ((g[0] & 0xffc0) === 0xfec0) return true;
    if ((g[0] & 0xff00) === 0xff00) return true;
    if (g[0] === 0x2001 && g[1] === 0x0db8) return true;
    if (g[0] === 0x2002) return true;
    return false;
  }

  return false;
}

export function isPublicIpLiteral(hostname: string): boolean {
  const normalized = normalizeIpLiteral(hostname);
  if (!normalized || normalized.length > 45) return false;
  if (parseIpv4Octets(normalized)) {
    return !isPrivateOrReservedIp(normalized);
  }
  if (normalized.includes(":")) {
    return parseIpv6Groups(normalized) !== null && !isPrivateOrReservedIp(normalized);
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

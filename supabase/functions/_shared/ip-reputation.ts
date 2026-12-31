export interface IpReputationResult {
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

export interface LookupIpReputationOptions {
  envGet?: (key: string) => string | undefined;
  fetchImpl?: typeof fetch;
  now?: () => number;
  bypassCache?: boolean;
}

interface CacheEntry {
  result: IpReputationResult;
  expiresAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const PROVIDER_TIMEOUT_MS = 3500;
const reputationCache = new Map<string, CacheEntry>();

function defaultEnvGet(key: string): string | undefined {
  if (typeof Deno !== "undefined" && typeof Deno.env?.get === "function") {
    return Deno.env.get(key);
  }
  return undefined;
}

function normalizeIpLiteral(ip: string): string {
  return ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
}

function clampScore(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
  if (typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim())) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(100, Math.round(parsed)));
    }
  }
  return null;
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeCountryCode(value: unknown): string | null {
  const s = nonEmptyString(value);
  if (!s) return null;
  const upper = s.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper) && upper !== "XX" && upper !== "ZZ") {
    return upper;
  }
  return null;
}

export function isValidIpSyntax(ip: string): boolean {
  const normalized = normalizeIpLiteral(ip);
  if (!normalized || normalized.length > 45) return false;

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized)) {
    const octets = normalized.split(".");
    return octets.every((part) => {
      if (part.length > 1 && part.startsWith("0")) return false;
      const n = Number(part);
      return Number.isInteger(n) && n >= 0 && n <= 255;
    });
  }

  if (normalized.includes(":")) {
    // Allow IPv4-mapped IPv6 like ::ffff:127.0.0.1
    if (normalized.startsWith("::ffff:")) {
      const rest = normalized.slice(7);
      if (rest.includes(".")) {
        return isValidIpSyntax(rest);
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
    return groups.every((g) => g.length <= 4);
  }

  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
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
      (a === 100 && b >= 64 && b <= 127) || // CGNAT RFC 6598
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

export function isValidPublicIp(ip: string): boolean {
  return isValidIpSyntax(ip) && !isPrivateOrReservedIp(ip);
}

export function clearIpReputationCache(): void {
  reputationCache.clear();
}

function emptyResult(ip: string, error: string | null = null): IpReputationResult {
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

function pruneCache(nowMs: number): void {
  if (reputationCache.size < CACHE_MAX_ENTRIES) return;
  for (const [key, entry] of reputationCache) {
    if (nowMs >= entry.expiresAt) {
      reputationCache.delete(key);
    }
  }
  if (reputationCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = reputationCache.keys().next().value;
    if (oldestKey !== undefined) {
      reputationCache.delete(oldestKey);
    }
  }
}

export function hasConfiguredIpReputationProvider(
  envGet: (key: string) => string | undefined = defaultEnvGet,
): boolean {
  const hasScamalytics = Boolean(
    nonEmptyString(envGet("SCAMALYTICS_USER")) && nonEmptyString(envGet("SCAMALYTICS_API_KEY")),
  );
  return Boolean(
    nonEmptyString(envGet("PROXYCHECK_API_KEY")) ||
      hasScamalytics ||
      nonEmptyString(envGet("ABUSEIPDB_API_KEY")) ||
      nonEmptyString(envGet("GREYNOISE_API_KEY")) ||
      nonEmptyString(envGet("IP2LOCATION_API_KEY")),
  );
}

interface ProviderPartial {
  provider: string;
  fraudScore?: number | null;
  abuseConfidenceScore?: number | null;
  abuseReports?: number | null;
  isProxy?: boolean;
  isVpn?: boolean;
  isTor?: boolean;
  isBlacklisted?: boolean;
  greyNoiseClassification?: "benign" | "malicious" | "unknown" | null;
  greyNoiseNoise?: boolean;
  greyNoiseRiot?: boolean;
  countryCode?: string | null;
  isp?: string | null;
}

async function fetchJsonWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  headers: Record<string, string> = { Accept: "application/json" },
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers,
      signal: controller.signal,
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return { ok: false, status: response.status, data: null };
    }
    const parsed = (await response.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: response.status, data: null };
    }
    return { ok: true, status: response.status, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timeout);
  }
}

async function queryProxyCheck(
  ip: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<ProviderPartial | null> {
  const url =
    `https://proxycheck.io/v2/${encodeURIComponent(ip)}?key=${encodeURIComponent(apiKey)}&vpn=1&asn=1&risk=1`;
  const res = await fetchJsonWithTimeout(url, fetchImpl);
  if (!res.ok || !res.data) return null;

  const status = nonEmptyString(res.data.status)?.toLowerCase();
  if (status !== "ok" && status !== "warning") return null;

  const entry = res.data[ip] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== "object") return null;

  const typeRaw = (nonEmptyString(entry.type) ?? "").toLowerCase();
  return {
    provider: "proxycheck",
    fraudScore: clampScore(entry.risk),
    isProxy: String(entry.proxy ?? "").toLowerCase() === "yes",
    isVpn: typeRaw.includes("vpn"),
    isTor: typeRaw === "tor",
    countryCode: normalizeCountryCode(entry.isocode),
    isp: nonEmptyString(entry.provider) ?? nonEmptyString(entry.organisation),
  };
}

async function queryScamalytics(
  ip: string,
  user: string,
  apiKey: string,
  baseUrlOverride: string | null,
  fetchImpl: typeof fetch,
): Promise<ProviderPartial | null> {
  const defaultBase = `https://api11.scamalytics.com/v3/${encodeURIComponent(user)}/`;
  const rawBase = baseUrlOverride ?? defaultBase;
  let url: string;
  try {
    const parsedBase = new URL(rawBase);
    parsedBase.searchParams.set("key", apiKey);
    parsedBase.searchParams.set("ip", ip);
    url = parsedBase.toString();
  } catch {
    return null;
  }

  const res = await fetchJsonWithTimeout(url, fetchImpl);
  if (!res.ok || !res.data) return null;

  // Support v3 nested shape
  const nested = res.data.scamalytics;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const sc = nested as Record<string, unknown>;
    const status = nonEmptyString(sc.status)?.toLowerCase();
    if (status && status !== "ok") return null;
    const proxyObj =
      sc.scamalytics_proxy && typeof sc.scamalytics_proxy === "object" && !Array.isArray(sc.scamalytics_proxy)
        ? (sc.scamalytics_proxy as Record<string, unknown>)
        : {};
    const external =
      res.data.external_datasources && typeof res.data.external_datasources === "object" && !Array.isArray(res.data.external_datasources)
        ? (res.data.external_datasources as Record<string, unknown>)
        : {};
    const maxmind =
      external.maxmind_geolite2 && typeof external.maxmind_geolite2 === "object" && !Array.isArray(external.maxmind_geolite2)
        ? (external.maxmind_geolite2 as Record<string, unknown>)
        : {};
    const isVpn = Boolean(proxyObj.is_vpn);
    const isTor = Boolean(proxyObj.is_tor);
    const isProxy = Boolean(proxyObj.is_public_proxy) || isVpn || isTor;
    const isBlacklisted = Boolean(sc.is_blacklisted_external);

    return {
      provider: "scamalytics",
      fraudScore: clampScore(sc.scamalytics_score ?? sc.score),
      isProxy,
      isVpn,
      isTor,
      isBlacklisted,
      countryCode: normalizeCountryCode(maxmind.ip_country_code ?? sc.country_code),
      isp: nonEmptyString(sc.isp ?? maxmind.as_org),
    };
  }

  // Support v2 flat shape
  const flatStatus = nonEmptyString(res.data.status)?.toLowerCase();
  if (flatStatus && flatStatus !== "ok") return null;
  const flatScore = clampScore(res.data.score);
  if (flatScore === null && res.data.risk === undefined) return null;

  return {
    provider: "scamalytics",
    fraudScore: flatScore,
    isProxy: Boolean(res.data.is_proxy ?? res.data.proxy),
    isVpn: Boolean(res.data.is_vpn ?? res.data.vpn),
    isTor: Boolean(res.data.is_tor ?? res.data.tor),
    isBlacklisted: Boolean(res.data.is_blacklisted_external ?? res.data.blacklisted),
    countryCode: normalizeCountryCode(res.data.country_code),
    isp: nonEmptyString(res.data.isp),
  };
}

async function queryIp2Location(
  ip: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<ProviderPartial | null> {
  const url =
    `https://api.ip2location.io/?key=${encodeURIComponent(apiKey)}&ip=${encodeURIComponent(ip)}&format=json`;
  const res = await fetchJsonWithTimeout(url, fetchImpl);
  if (!res.ok || !res.data) return null;
  if (res.data.error) return null;

  const proxyObj =
    res.data.proxy && typeof res.data.proxy === "object" && !Array.isArray(res.data.proxy)
      ? (res.data.proxy as Record<string, unknown>)
      : {};
  const isVpn = Boolean(proxyObj.is_vpn);
  const isTor = Boolean(proxyObj.is_tor);
  const isProxy = Boolean(res.data.is_proxy) || isVpn || isTor;

  return {
    provider: "ip2location",
    isProxy,
    isVpn,
    isTor,
    countryCode: normalizeCountryCode(res.data.country_code),
    isp: nonEmptyString(res.data.as),
  };
}

async function queryAbuseIpDb(
  ip: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<ProviderPartial | null> {
  const url =
    `https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=90`;
  const res = await fetchJsonWithTimeout(url, fetchImpl, {
    Key: apiKey,
    Accept: "application/json",
  });
  if (!res.ok || !res.data) return null;

  const inner = res.data.data;
  if (!inner || typeof inner !== "object" || Array.isArray(inner)) return null;
  const d = inner as Record<string, unknown>;

  const abuseReports =
    typeof d.totalReports === "number" && Number.isFinite(d.totalReports)
      ? Math.max(0, Math.round(d.totalReports))
      : null;

  return {
    provider: "abuseipdb",
    abuseConfidenceScore: clampScore(d.abuseConfidenceScore),
    abuseReports,
    isTor: Boolean(d.isTor),
    countryCode: normalizeCountryCode(d.countryCode),
    isp: nonEmptyString(d.isp),
  };
}

async function queryGreyNoise(
  ip: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<ProviderPartial | null> {
  const url = `https://api.greynoise.io/v3/community/${encodeURIComponent(ip)}`;
  const res = await fetchJsonWithTimeout(url, fetchImpl, {
    key: apiKey,
    Accept: "application/json",
  });

  if (res.status === 404) {
    return {
      provider: "greynoise",
      greyNoiseNoise: false,
      greyNoiseRiot: false,
      greyNoiseClassification: "unknown",
    };
  }

  if (!res.ok || !res.data) return null;

  const clsRaw = nonEmptyString(res.data.classification)?.toLowerCase();
  const classification: "benign" | "malicious" | "unknown" =
    clsRaw === "benign" || clsRaw === "malicious" ? clsRaw : "unknown";

  return {
    provider: "greynoise",
    greyNoiseNoise: res.data.noise === true,
    greyNoiseRiot: res.data.riot === true,
    greyNoiseClassification: classification,
  };
}

async function queryPrimaryOrFallback(
  ip: string,
  envGet: (key: string) => string | undefined,
  fetchImpl: typeof fetch,
): Promise<ProviderPartial | null> {
  const preferred = (nonEmptyString(envGet("IP_REPUTATION_PRIMARY")) ?? "proxycheck").toLowerCase();
  const proxyCheckKey = nonEmptyString(envGet("PROXYCHECK_API_KEY"));
  const scamUser = nonEmptyString(envGet("SCAMALYTICS_USER"));
  const scamKey = nonEmptyString(envGet("SCAMALYTICS_API_KEY"));
  const scamBase = nonEmptyString(envGet("SCAMALYTICS_BASE_URL"));
  const ip2LocKey = nonEmptyString(envGet("IP2LOCATION_API_KEY"));

  const runProxyCheck = () => (proxyCheckKey ? queryProxyCheck(ip, proxyCheckKey, fetchImpl) : Promise.resolve(null));
  const runScamalytics = () =>
    scamUser && scamKey ? queryScamalytics(ip, scamUser, scamKey, scamBase, fetchImpl) : Promise.resolve(null);

  const chain = preferred === "scamalytics"
    ? [runScamalytics, runProxyCheck]
    : [runProxyCheck, runScamalytics];

  for (const runner of chain) {
    const partial = await runner();
    if (partial) return partial;
  }

  if (ip2LocKey) {
    return await queryIp2Location(ip, ip2LocKey, fetchImpl);
  }

  return null;
}

function mergePartial(target: IpReputationResult, partial: ProviderPartial): void {
  target.providersUsed.push(partial.provider);
  if (partial.fraudScore !== undefined && partial.fraudScore !== null && target.fraudScore === null) {
    target.fraudScore = partial.fraudScore;
  }
  if (partial.abuseConfidenceScore !== undefined && partial.abuseConfidenceScore !== null) {
    target.abuseConfidenceScore = partial.abuseConfidenceScore;
  }
  if (partial.abuseReports !== undefined && partial.abuseReports !== null) {
    target.abuseReports = partial.abuseReports;
  }
  if (partial.isProxy) target.isProxy = true;
  if (partial.isVpn) target.isVpn = true;
  if (partial.isTor) target.isTor = true;
  if (partial.isBlacklisted) target.isBlacklisted = true;
  if (partial.greyNoiseClassification !== undefined && partial.greyNoiseClassification !== null) {
    target.greyNoiseClassification = partial.greyNoiseClassification;
  }
  if (partial.greyNoiseNoise) target.greyNoiseNoise = true;
  if (partial.greyNoiseRiot) target.greyNoiseRiot = true;
  if (partial.countryCode && !target.countryCode) {
    target.countryCode = partial.countryCode;
  }
  if (partial.isp && !target.isp) {
    target.isp = partial.isp;
  }
}

export async function lookupIpReputation(
  rawIp: string,
  options: LookupIpReputationOptions = {},
): Promise<IpReputationResult> {
  const ip = normalizeIpLiteral(rawIp);
  if (!isValidIpSyntax(ip)) {
    return emptyResult(ip, "invalid_ip");
  }
  if (isPrivateOrReservedIp(ip)) {
    return emptyResult(ip, "private_ip");
  }

  const envGet = options.envGet ?? defaultEnvGet;
  const fetchImpl = options.fetchImpl ?? fetch;
  const nowFn = options.now ?? Date.now;
  const nowMs = nowFn();

  if (!options.bypassCache) {
    const cached = reputationCache.get(ip);
    if (cached && nowMs < cached.expiresAt) {
      return {
        ...cached.result,
        providersUsed: [...cached.result.providersUsed],
      };
    }
    if (cached) {
      reputationCache.delete(ip);
    }
  }

  if (!hasConfiguredIpReputationProvider(envGet)) {
    return emptyResult(ip, "ip_reputation_unavailable");
  }

  const abuseKey = nonEmptyString(envGet("ABUSEIPDB_API_KEY"));
  const greyNoiseKey = nonEmptyString(envGet("GREYNOISE_API_KEY"));

  const [primaryResult, abuseResult, greyNoiseResult] = await Promise.all([
    queryPrimaryOrFallback(ip, envGet, fetchImpl),
    abuseKey ? queryAbuseIpDb(ip, abuseKey, fetchImpl) : Promise.resolve(null),
    greyNoiseKey ? queryGreyNoise(ip, greyNoiseKey, fetchImpl) : Promise.resolve(null),
  ]);

  const merged = emptyResult(ip, null);
  for (const partial of [primaryResult, abuseResult, greyNoiseResult]) {
    if (partial) {
      mergePartial(merged, partial);
    }
  }

  if (merged.providersUsed.length === 0) {
    return emptyResult(ip, "ip_reputation_unavailable");
  }

  if (!options.bypassCache) {
    pruneCache(nowMs);
    reputationCache.set(ip, {
      result: { ...merged, providersUsed: [...merged.providersUsed] },
      expiresAt: nowMs + CACHE_TTL_MS,
    });
  }

  return merged;
}

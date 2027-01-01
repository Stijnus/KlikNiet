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

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const parts = [m[1], m[2], m[3], m[4]];
  const nums: number[] = [];
  for (const part of parts) {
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

export function parseIpv6Groups(raw: string): number[] | null {
  const normalized = normalizeIpLiteral(raw);
  if (!normalized || normalized.length > 45 || !normalized.includes(":")) return null;
  if (normalized.includes(":::")) return null;

  // Reject single leading or trailing ':' (only '::' is valid at edges)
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

function formatCanonicalIpv6(groups: number[]): string {
  // RFC 5952 longest run of >= 2 zero hextets compressed to '::'
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;
  for (let i = 0; i < 8; i++) {
    if (groups[i] === 0) {
      if (curStart === -1) curStart = i;
      curLen++;
      if (curLen > bestLen) {
        bestStart = curStart;
        bestLen = curLen;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }
  if (bestLen < 2) {
    return groups.map((g) => g.toString(16)).join(":");
  }
  const left = groups.slice(0, bestStart).map((g) => g.toString(16)).join(":");
  const right = groups.slice(bestStart + bestLen).map((g) => g.toString(16)).join(":");
  return `${left}::${right}`;
}

function normalizeIpLiteral(ip: string): string {
  return ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
}

function canonicalizeIp(ip: string): string {
  const normalized = normalizeIpLiteral(ip);
  if (normalized.includes(":")) {
    const groups = parseIpv6Groups(normalized);
    if (groups) {
      return formatCanonicalIpv6(groups);
    }
  }
  return normalized;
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
  if (parseIpv4Octets(normalized)) return true;
  if (normalized.includes(":")) {
    return parseIpv6Groups(normalized) !== null;
  }
  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = normalizeIpLiteral(ip);
  const v4 = parseIpv4Octets(normalized);
  if (v4) {
    return isPrivateIpv4Octets(v4[0], v4[1], v4[2]);
  }

  if (normalized.includes(":")) {
    const g = parseIpv6Groups(normalized);
    if (!g) return true;
    const isZeroPrefix = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;
    // ::/128 (unspecified) and ::1/128 (loopback)
    if (isZeroPrefix && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    // ::ffff:0:0/96 (IPv4-mapped) — check embedded IPv4
    if (isZeroPrefix && g[5] === 0xffff) {
      return isPrivateIpv4Octets((g[6] >> 8) & 0xff, g[6] & 0xff, (g[7] >> 8) & 0xff);
    }
    // ::/96 (deprecated IPv4-compatible)
    if (isZeroPrefix && g[5] === 0) return true;
    // 64:ff9b::/96 (NAT64)
    if (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) return true;
    // fc00::/7 (unique local)
    if ((g[0] & 0xfe00) === 0xfc00) return true;
    // fe80::/10 (link-local)
    if ((g[0] & 0xffc0) === 0xfe80) return true;
    // fec0::/10 (deprecated site-local)
    if ((g[0] & 0xffc0) === 0xfec0) return true;
    // ff00::/8 (multicast)
    if ((g[0] & 0xff00) === 0xff00) return true;
    // 2001:db8::/32 (documentation)
    if (g[0] === 0x2001 && g[1] === 0x0db8) return true;
    // 2002::/16 (6to4)
    if (g[0] === 0x2002) return true;
    return false;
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

  let entry = res.data[ip] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== "object") {
    const fallbackKey = Object.keys(res.data).find((k) => k !== "status" && k !== "message" && k !== "node" && k !== "query time");
    if (fallbackKey) {
      entry = res.data[fallbackKey] as Record<string, unknown> | undefined;
    }
  }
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
  const normalized = normalizeIpLiteral(rawIp);
  if (!isValidIpSyntax(normalized)) {
    return emptyResult(normalized, "invalid_ip");
  }
  const ip = canonicalizeIp(normalized);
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

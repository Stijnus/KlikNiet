import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ScanResult } from "../domain/scan";

const INBOX_TOKEN_KEY = "@klikniet/inbox-token";
const TOKEN_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export interface StorageLike {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export type RandomBytesProvider = (size: number) => Uint8Array | null;

function getSecureRandomBytes(size: number): Uint8Array | null {
  const webCrypto = (globalThis as { crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array } }).crypto;
  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    const bytes = new Uint8Array(size);
    webCrypto.getRandomValues(bytes);
    return bytes;
  }
  try {
    // Lazy require avoids importing native modules in pure Node unit-test environments
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCrypto = require("expo-crypto") as { getRandomBytes?: (byteCount: number) => Uint8Array };
    if (expoCrypto && typeof expoCrypto.getRandomBytes === "function") {
      return expoCrypto.getRandomBytes(size);
    }
  } catch {
    // expo-crypto unavailable in this runtime
  }
  return null;
}

export function generateInboxToken(
  length = 24,
  randomBytesProvider: RandomBytesProvider = getSecureRandomBytes,
): string {
  if (length <= 0) return "";
  const maxValid = Math.floor(256 / TOKEN_CHARS.length) * TOKEN_CHARS.length;
  let token = "";
  let attempts = 0;
  const maxAttempts = 16;

  while (token.length < length && attempts < maxAttempts) {
    attempts++;
    const remaining = length - token.length;
    const chunkSize = Math.max(remaining * 2, 16);
    const bytes = randomBytesProvider(chunkSize);
    if (!bytes || bytes.length === 0) break;
    for (let i = 0; i < bytes.length && token.length < length; i++) {
      const b = bytes[i];
      if (b < maxValid) {
        token += TOKEN_CHARS[b % TOKEN_CHARS.length];
      }
    }
  }

  while (token.length < length) {
    token += TOKEN_CHARS[Math.floor(Math.random() * TOKEN_CHARS.length)];
  }
  return token;
}

export async function getOrCreateInboxToken(
  storage: StorageLike = AsyncStorage,
): Promise<string> {
  try {
    const existing = await storage.getItem(INBOX_TOKEN_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,64}$/.test(existing)) {
      return existing;
    }
  } catch {
    // proceed to generate a fresh token
  }
  const token = generateInboxToken(24);
  try {
    await storage.setItem(INBOX_TOKEN_KEY, token);
  } catch {
    // non-fatal
  }
  return token;
}

export function getEmailScanDomain(): string {
  const configured = process.env.EXPO_PUBLIC_EMAIL_SCAN_DOMAIN?.trim();
  if (configured && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(configured)) {
    return configured.toLowerCase();
  }
  return "klikniet.be";
}

export function buildPersonalForwardAddress(token: string, domain = getEmailScanDomain()): string {
  return `scan+${token}@${domain}`;
}

export function buildGeneralForwardAddress(domain = getEmailScanDomain()): string {
  return `check@${domain}`;
}

export async function fetchForwardedEmailScans(
  token: string,
  action: "list" | "consume" = "consume",
): Promise<{ scans: ScanResult[]; error: string | null }> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { scans: [], error: "forwarded_scans_offline" };
  }
  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("forwarded-scans", {
      body: { token, action },
    });
    if (error || !data) {
      return { scans: [], error: "forwarded_scans_unavailable" };
    }
    const payload = data as { scans?: ScanResult[]; error?: string | null };
    return {
      scans: Array.isArray(payload.scans) ? payload.scans : [],
      error: payload.error ?? null,
    };
  } catch {
    return { scans: [], error: "forwarded_scans_unavailable" };
  }
}

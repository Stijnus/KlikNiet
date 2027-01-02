import type { ReleaseChannel } from "../domain/config";

export interface UpdatesAdapter {
  isEnabled: boolean;
  channel: string | null;
  runtimeVersion: string | null;
  updateId: string | null;
  setUpdateRequestHeadersOverride: (headers: Record<string, string> | null) => void;
  checkForUpdateAsync: () => Promise<{ isAvailable: boolean }>;
  fetchUpdateAsync: () => Promise<unknown>;
  reloadAsync: () => Promise<void>;
}

export interface ReleaseChannelDeps {
  updates?: UpdatesAdapter | null;
  platformOs?: string;
  isDev?: boolean;
  appEnv?: string;
  onBeforeReload?: () => Promise<void> | void;
}

export interface ReleaseChannelInfo {
  channel: ReleaseChannel;
  isOtaSupported: boolean;
  runtimeVersion: string | null;
  updateId: string | null;
  nativeChannel: string | null;
}

export type SwitchReleaseChannelResult =
  | {
      ok: true;
      mode: "ota_reloaded" | "local_preference";
      channel: ReleaseChannel;
    }
  | {
      ok: false;
      mode: "ota_no_update" | "error";
      channel: ReleaseChannel;
      targetChannel: ReleaseChannel;
      error: string;
    };

function loadDefaultUpdatesAdapter(): UpdatesAdapter | null {
  try {
    const mod = require("expo-updates") as Partial<UpdatesAdapter>;
    if (
      typeof mod.setUpdateRequestHeadersOverride !== "function" ||
      typeof mod.checkForUpdateAsync !== "function" ||
      typeof mod.fetchUpdateAsync !== "function" ||
      typeof mod.reloadAsync !== "function"
    ) {
      return null;
    }
    return {
      isEnabled: Boolean(mod.isEnabled),
      channel: typeof mod.channel === "string" ? mod.channel : null,
      runtimeVersion: typeof mod.runtimeVersion === "string" ? mod.runtimeVersion : null,
      updateId: typeof mod.updateId === "string" ? mod.updateId : null,
      setUpdateRequestHeadersOverride: mod.setUpdateRequestHeadersOverride,
      checkForUpdateAsync: mod.checkForUpdateAsync,
      fetchUpdateAsync: mod.fetchUpdateAsync,
      reloadAsync: mod.reloadAsync,
    };
  } catch {
    return null;
  }
}

function resolvePlatformOs(deps?: ReleaseChannelDeps): string {
  if (deps?.platformOs) return deps.platformOs;
  try {
    const { Platform } = require("react-native") as { Platform?: { OS?: string } };
    return Platform?.OS ?? "web";
  } catch {
    return "web";
  }
}

function resolveIsDev(deps?: ReleaseChannelDeps): boolean {
  if (typeof deps?.isDev === "boolean") return deps.isDev;
  return typeof __DEV__ !== "undefined" ? Boolean(__DEV__) : process.env.NODE_ENV !== "production";
}

function resolveUpdates(deps?: ReleaseChannelDeps): UpdatesAdapter | null {
  if (deps && "updates" in deps) return deps.updates ?? null;
  return loadDefaultUpdatesAdapter();
}

export function getReleaseChannelInfo(
  configChannel: ReleaseChannel,
  deps?: ReleaseChannelDeps,
): ReleaseChannelInfo {
  const updates = resolveUpdates(deps);
  const platformOs = resolvePlatformOs(deps);
  const isDev = resolveIsDev(deps);
  const appEnv = deps?.appEnv ?? process.env.EXPO_PUBLIC_APP_ENV;
  const isOtaSupported = Boolean(platformOs !== "web" && !isDev && updates?.isEnabled);

  const nativeChannel = updates?.channel ?? null;
  const channel: ReleaseChannel =
    (updates?.isEnabled && nativeChannel === "beta") || appEnv === "beta"
      ? "beta"
      : configChannel;

  return {
    channel,
    isOtaSupported,
    runtimeVersion: updates?.runtimeVersion ?? null,
    updateId: updates?.updateId ?? null,
    nativeChannel,
  };
}

export async function switchToReleaseChannel(
  target: ReleaseChannel,
  deps?: ReleaseChannelDeps,
): Promise<SwitchReleaseChannelResult> {
  const updates = resolveUpdates(deps);
  const platformOs = resolvePlatformOs(deps);
  const isDev = resolveIsDev(deps);
  const isOtaSupported = Boolean(platformOs !== "web" && !isDev && updates?.isEnabled);

  if (!isOtaSupported || !updates) {
    return {
      ok: true,
      mode: "local_preference",
      channel: target,
    };
  }

  const isNativeBeta = updates.channel === "beta";
  const currentChannel: ReleaseChannel = isNativeBeta ? "beta" : "stable";
  const isReturningHome = target === currentChannel;
  const headers: Record<string, string> | null = isReturningHome
    ? null
    : target === "beta"
      ? { "expo-channel-name": "beta" }
      : { "expo-channel-name": "production" };

  try {
    try {
      updates.setUpdateRequestHeadersOverride(headers);
    } catch (overrideError) {
      const msg = overrideError instanceof Error ? overrideError.message : String(overrideError);
      if (isReturningHome && msg.includes("disableAntiBrickingMeasures")) {
        return {
          ok: true,
          mode: "local_preference",
          channel: currentChannel,
        };
      }
      return {
        ok: false,
        mode: "error",
        channel: currentChannel,
        targetChannel: target,
        error: msg,
      };
    }

    let check: { isAvailable: boolean };
    try {
      check = await updates.checkForUpdateAsync();
    } catch (checkError) {
      if (headers !== null) {
        try {
          updates.setUpdateRequestHeadersOverride(null);
        } catch {
          // ignore rollback error
        }
      }
      const msg = checkError instanceof Error ? checkError.message : String(checkError);
      const isMissingChannel = /no channel named|status\s*code\s*404|\b404\b/i.test(msg);
      if (isReturningHome) {
        return {
          ok: true,
          mode: "local_preference",
          channel: currentChannel,
        };
      }
      if (isMissingChannel) {
        return {
          ok: false,
          mode: "ota_no_update",
          channel: currentChannel,
          targetChannel: target,
          error: "no_ota_update",
        };
      }
      return {
        ok: false,
        mode: "error",
        channel: currentChannel,
        targetChannel: target,
        error: msg,
      };
    }

    if (!check.isAvailable) {
      if (headers !== null) {
        // Revert header override so the device remains cleanly on its embedded channel until an OTA exists.
        updates.setUpdateRequestHeadersOverride(null);
      }
      if (isReturningHome) {
        return {
          ok: true,
          mode: "local_preference",
          channel: currentChannel,
        };
      }
      return {
        ok: false,
        mode: "ota_no_update",
        channel: currentChannel,
        targetChannel: target,
        error: "no_ota_update",
      };
    }

    await updates.fetchUpdateAsync();
    if (deps?.onBeforeReload) {
      await deps.onBeforeReload();
    }
    await updates.reloadAsync();
    return {
      ok: true,
      mode: "ota_reloaded",
      channel: target,
    };
  } catch (error) {
    if (headers !== null) {
      try {
        updates.setUpdateRequestHeadersOverride(null);
      } catch {
        // ignore rollback error
      }
    }
    return {
      ok: false,
      mode: "error",
      channel: currentChannel,
      targetChannel: target,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

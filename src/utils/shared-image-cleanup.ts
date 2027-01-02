interface NativeSharedImageModule {
  cleanupSharedImage?: (uri: string) => Promise<boolean>;
}

/**
 * Deletes temporary iOS Share Extension images stored in the shared App Group container.
 * No-ops safely on web, Android, or older native binaries.
 */
export async function cleanupSharedImageUri(uri: string | null | undefined): Promise<void> {
  if (!uri || !uri.includes("shared-image-")) return;
  try {
    const { NativeModules, Platform } = require("react-native") as {
      NativeModules?: { KlikNietOcr?: NativeSharedImageModule };
      Platform?: { OS?: string };
    };
    if (Platform?.OS !== "ios") return;
    const mod = NativeModules?.KlikNietOcr;
    if (!mod || typeof mod.cleanupSharedImage !== "function") return;
    await mod.cleanupSharedImage(uri);
  } catch {
    // Best-effort cleanup; stale files are also swept on app launch.
  }
}

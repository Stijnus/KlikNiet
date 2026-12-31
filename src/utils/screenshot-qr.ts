type BarcodeDetectionResult = {
  rawValue?: string;
};

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectionResult[]>;
};

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

/**
 * Privacy-first on-device QR detection from an image URI.
 * - Web: uses the browser's built-in BarcodeDetector API when available (no uploads).
 * - iOS/Android: falls back to `expo-camera`'s on-device `scanFromURLAsync`.
 * Silently returns `null` on unsupported platforms or if detection fails.
 */
export async function detectQrFromImageUri(uri: string): Promise<string | null> {
  if (!uri) return null;

  const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (typeof Detector === "function" && typeof createImageBitmap === "function" && typeof fetch === "function") {
    let bitmap: ImageBitmap | null = null;
    try {
      const detector = new Detector({ formats: ["qr_code"] });
      const response = await fetch(uri);
      const blob = await response.blob();
      bitmap = await createImageBitmap(blob);
      const results = await detector.detect(bitmap);
      const first = results.find((entry) => typeof entry.rawValue === "string" && entry.rawValue.trim().length > 0);
      return first?.rawValue?.trim() ?? null;
    } catch {
      return null;
    } finally {
      if (bitmap && typeof bitmap.close === "function") {
        bitmap.close();
      }
    }
  }

  // Native fallback (iOS/Android) using expo-camera on-device barcode scanning
  try {
    const { Platform } = require("react-native") as { Platform: { OS: string } };
    if (Platform.OS !== "web") {
      const Camera = require("expo-camera") as {
        scanFromURLAsync?: (url: string, barcodeTypes?: string[]) => Promise<Array<{ data?: string }>>;
      };
      if (typeof Camera.scanFromURLAsync === "function") {
        const results = await Camera.scanFromURLAsync(uri, ["qr"]);
        const first = results.find((entry) => typeof entry.data === "string" && entry.data.trim().length > 0);
        return first?.data?.trim() ?? null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

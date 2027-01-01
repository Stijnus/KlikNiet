export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const url = new URL(path);
    // The share hook owns navigation; Router must not also open the reserved /share path.
    if (url.protocol === "klikniet:" && url.hostname === "share") return "";
  } catch {
    // Leave ordinary paths and malformed URLs to Router's existing handling.
  }
  return path;
}

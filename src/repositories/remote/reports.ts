import type { ScanResult } from "../../domain/scan";
import type { Json } from "../../lib/database.types";
import { getSupabaseClient } from "../../lib/supabase";

export async function submitReport(result: ScanResult, inputRaw: string): Promise<boolean> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") return false;
  try {
    const reasons: Json = result.reasons.map((reason) => ({
      id: reason.id,
      label: reason.label,
      detail: reason.detail,
      severity: reason.severity,
    }));

    const { data, error } = await getSupabaseClient().functions.invoke("submit-report", {
      body: {
        scan_kind: result.kind,
        risk_level: result.risk,
        headline: result.headline.slice(0, 300),
        summary: result.summary.slice(0, 1000),
        reasons,
        input_raw: inputRaw.slice(0, 10_000),
      },
    });
    if (error) return false;
    return Boolean(data && typeof data === "object" && (data as { ok?: unknown }).ok === true);
  } catch {
    return false;
  }
}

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

    const { error } = await getSupabaseClient().from("reports").insert({
      scan_kind: result.kind,
      risk_level: result.risk,
      headline: result.headline,
      summary: result.summary,
      reasons,
      input_raw: inputRaw,
    });
    return !error;
  } catch {
    return false;
  }
}

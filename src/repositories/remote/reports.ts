import type { ScanResult } from "../../domain/scan";
import type { Json } from "../../lib/database.types";
import { getSupabaseClient } from "../../lib/supabase";

export async function submitReport(result: ScanResult, inputRaw: string): Promise<void> {
  try {
    const reasons: Json = result.reasons.map((reason) => ({
      id: reason.id,
      label: reason.label,
      detail: reason.detail,
      severity: reason.severity,
    }));

    await getSupabaseClient().from("reports").insert({
      scan_kind: result.kind,
      risk_level: result.risk,
      headline: result.headline,
      summary: result.summary,
      reasons,
      input_raw: inputRaw,
    });
  } catch {
    // fire-and-forget — never surfaces to the user
  }
}

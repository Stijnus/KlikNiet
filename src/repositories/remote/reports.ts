import type { ScanResult } from "../../domain/scan";
import { getSupabaseClient } from "../../lib/supabase";

export async function submitReport(result: ScanResult, inputRaw: string): Promise<void> {
  try {
    await getSupabaseClient().from("reports").insert({
      scan_kind: result.kind,
      risk_level: result.risk,
      headline: result.headline,
      summary: result.summary,
      reasons: result.reasons,
      input_raw: inputRaw,
    });
  } catch {
    // fire-and-forget — never surfaces to the user
  }
}

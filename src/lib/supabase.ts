import { fetchWithTimeout } from "./fetch-with-timeout";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

let client: ReturnType<typeof createClient<Database>> | null = null;

export type SupabaseClient = ReturnType<typeof createClient<Database>>;

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase environment variables are not configured.");
  }

  client = createClient<Database>(supabaseUrl, supabaseAnonKey, { global: { fetch: fetchWithTimeout } });
  return client;
}

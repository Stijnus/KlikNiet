import { createClient } from "@supabase/supabase-js";

let client: ReturnType<typeof createClient> | null = null;

export type SupabaseClient = ReturnType<typeof createClient>;

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase environment variables are not configured.");
  }

  client = createClient(supabaseUrl, supabaseAnonKey);
  return client;
}

import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

// Server-only client with the secret key. It skips the privacy rules, so it is
// used only after the code has checked who is asking, and only to write agent results.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const adminConfigured = () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

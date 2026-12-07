// Supabase settings come from environment variables (set in Vercel, never in the code).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// Until the settings exist, the app still opens and says it isn't connected yet.
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

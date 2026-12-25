import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

// Uses the secret key: bypasses RLS. Only for writes the backend must own
// (e.g. saving extracted resume text). Never expose this client or the key.
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

import { createBrowserClient } from "@supabase/ssr";

// Supabase client for Client Components (browser). Uses the same session cookies as the server.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}

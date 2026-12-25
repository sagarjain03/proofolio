import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SESSION_ONLY_COOKIE, withRememberChoice } from "./session-cookies";

// Supabase client for Server Components, Server Actions and Route Handlers.
// Create a new one per request; never share it.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          const sessionOnly = cookieStore.has(SESSION_ONLY_COOKIE);
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, withRememberChoice(options, sessionOnly)),
            );
          } catch {
            // Called from a Server Component, where cookies are read-only.
            // Safe to ignore: proxy.ts refreshes the session on every request.
          }
        },
      },
    },
  );
}

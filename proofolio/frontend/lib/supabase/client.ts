import { createBrowserClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { SESSION_ONLY_COOKIE, withRememberChoice } from "./session-cookies";

const readCookies = () =>
  parseCookieHeader(document.cookie).map(({ name, value }) => ({ name, value: value ?? "" }));

// Supabase client for Client Components (browser). Uses the same session cookies as the server.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: readCookies,
        setAll(cookiesToSet) {
          const sessionOnly = readCookies().some((c) => c.name === SESSION_ONLY_COOKIE);
          cookiesToSet.forEach(({ name, value, options }) => {
            document.cookie = serializeCookieHeader(
              name,
              value,
              withRememberChoice(options, sessionOnly),
            );
          });
        },
      },
    },
  );
}

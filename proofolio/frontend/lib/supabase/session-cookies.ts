import type { CookieOptions } from "@supabase/ssr";

// "Remember me" OFF is stored as this marker cookie. It is a session cookie itself,
// so the browser drops it together with the auth cookies when it closes.
// Not httpOnly on purpose: the browser Supabase client also refreshes the session
// and must know which kind of cookie to write. It holds no secret.
export const SESSION_ONLY_COOKIE = "proofolio-session-only";

// Supabase always asks for long-lived cookies. For session-only logins, drop the expiry.
// maxAge 0 means "delete this cookie", so that must stay as it is.
export function withRememberChoice(options: CookieOptions, sessionOnly: boolean): CookieOptions {
  if (!sessionOnly || options.maxAge === 0) return options;
  const sessionOptions = { ...options };
  delete sessionOptions.maxAge;
  delete sessionOptions.expires;
  return sessionOptions;
}

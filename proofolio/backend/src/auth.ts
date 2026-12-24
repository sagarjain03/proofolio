import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { RequestHandler, Response } from "express";
import { z } from "zod";
import { env } from "./env.js";

export type AuthUser = { id: string; email: string | null };

declare global {
  namespace Express {
    interface Locals {
      auth?: { user: AuthUser; supabase: SupabaseClient };
    }
  }
}

const bearerSchema = z.string().regex(/^Bearer [A-Za-z0-9._-]+$/);

// A Supabase client that acts as this user, so RLS applies to every query.
function createUserClient(token: string) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

// Verifies the Supabase access token from "Authorization: Bearer <token>".
// On success, res.locals.auth holds the user and a user-scoped Supabase client.
export const requireAuth: RequestHandler = async (req, res, next) => {
  const header = bearerSchema.safeParse(req.headers.authorization);
  if (!header.success) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const token = header.data.slice("Bearer ".length);
  const supabase = createUserClient(token);

  // Checks the signature and expiry.
  const { data, error } = await supabase.auth.getClaims(token);
  const sub = data?.claims.sub;
  if (error || !sub) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const email = data.claims.email;
  res.locals.auth = { user: { id: sub, email: typeof email === "string" ? email : null }, supabase };
  next();
};

// Use only in routes behind requireAuth.
export function getAuth(res: Response) {
  if (!res.locals.auth) throw new Error("getAuth used without requireAuth");
  return res.locals.auth;
}

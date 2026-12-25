import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuth } from "./auth.js";

// Keep in sync with frontend/lib/consent.ts.
export const CONSENT_VERSION = "v1";

const profileSchema = z.object({ role: z.enum(["candidate", "admin"]) });

// Use after requireAuth on every route that accepts or processes candidate data.
// Allows only candidates who gave consent for the current version.
export const requireConsent: RequestHandler = async (_req, res, next) => {
  const { user, supabase } = getAuth(res);

  // User-scoped client: RLS lets the user read only their own rows.
  const [profileRes, consentRes] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    supabase
      .from("consents")
      .select("id")
      .eq("user_id", user.id)
      .eq("consent_version", CONSENT_VERSION)
      .maybeSingle(),
  ]);

  if (profileRes.error || consentRes.error) {
    console.error("requireConsent lookup failed:", profileRes.error?.message ?? consentRes.error?.message);
    res.status(500).json({ error: "Could not check consent" });
    return;
  }

  const profile = profileSchema.safeParse(profileRes.data);
  if (!profile.success || profile.data.role !== "candidate") {
    res.status(403).json({ error: "Only candidates can do this" });
    return;
  }
  if (!consentRes.data) {
    res.status(403).json({ error: "Consent required" });
    return;
  }

  next();
};

import "server-only";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CONSENT_VERSION } from "@/lib/consent";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
  role: "candidate" | "admin";
  hasConsent: boolean;
};

const profileSchema = z.object({ role: z.enum(["candidate", "admin"]) });

// Reads the logged-in user, their role and consent. Redirects to /login if not logged in.
// Call it inside a <Suspense> boundary: it reads request data.
export async function getCurrentUser(): Promise<CurrentUser> {
  // Request-time work: Supabase auth reads the clock (Date.now()).
  await connection();
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  // RLS: a user can only read their own rows.
  const [profileRes, consentRes] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", claims.sub).maybeSingle(),
    supabase
      .from("consents")
      .select("id")
      .eq("user_id", claims.sub)
      .eq("consent_version", CONSENT_VERSION)
      .maybeSingle(),
  ]);

  const profile = profileSchema.safeParse(profileRes.data);
  if (profileRes.error || !profile.success) {
    throw new Error("Could not load your profile. Try again.");
  }
  if (consentRes.error) {
    throw new Error("Could not load your consent status. Try again.");
  }

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    role: profile.data.role,
    hasConsent: consentRes.data !== null,
  };
}

// For pages candidates may only see after giving consent. Admins always pass.
export async function requireConsentedUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user.role === "candidate" && !user.hasConsent) redirect("/consent");
  return user;
}

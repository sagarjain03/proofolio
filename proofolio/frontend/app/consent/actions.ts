"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { CONSENT_VERSION } from "@/lib/consent";
import { createClient } from "@/lib/supabase/server";

export type ConsentState = { error?: string };

const consentSchema = z.object({
  agree: z.literal("on", { error: "Tick the box to give consent." }),
});

const UNIQUE_VIOLATION = "23505";

export async function giveConsent(
  _prev: ConsentState,
  formData: FormData,
): Promise<ConsentState> {
  const parsed = consentSchema.safeParse({ agree: formData.get("agree") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Tick the box to give consent." };
  }

  const user = await getCurrentUser();
  if (user.role === "admin" || user.hasConsent) redirect("/dashboard");

  // RLS allows inserting only your own row; given_at is set by the database.
  const supabase = await createClient();
  const { error } = await supabase
    .from("consents")
    .insert({ user_id: user.id, consent_version: CONSENT_VERSION });

  // Already given (e.g. double submit): treat as success.
  if (error && error.code !== UNIQUE_VIOLATION) {
    return { error: "Could not save your consent. Try again." };
  }

  redirect("/dashboard");
}

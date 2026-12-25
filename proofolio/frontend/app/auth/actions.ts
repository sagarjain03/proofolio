"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SESSION_ONLY_COOKIE } from "@/lib/supabase/session-cookies";

export type AuthState = { error?: string; message?: string };

const emailSchema = z.email("Enter a valid email.").trim().toLowerCase();
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.");

const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  // An unticked checkbox is not sent at all.
  remember: z.literal("on").nullable(),
});

const signupSchema = z.object({
  fullName: z
    .string("Enter your full name.")
    .trim()
    .min(1, "Enter your full name.")
    .max(100, "Full name must be at most 100 characters."),
  email: emailSchema,
  password: passwordSchema,
});

const forgotPasswordSchema = z.object({ email: emailSchema });
const resetPasswordSchema = z.object({ password: passwordSchema });

const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Invalid input.";

async function getOrigin() {
  return (await headers()).get("origin") ?? "http://localhost:3000";
}

export async function signup(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const origin = await getOrigin();
  (await cookies()).delete(SESSION_ONLY_COOKIE);
  const supabase = await createClient();

  // The name goes to user metadata, for display only. Users can edit their own metadata,
  // so never use it for access checks. No role is passed, and the database trigger
  // sets role = 'candidate' anyway.
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { full_name: parsed.data.fullName },
    },
  });

  if (error) return { error: error.message };

  // Email confirmation ON: no session yet, user must click the email link.
  if (!data.session) {
    return { message: "Check your email and click the link to confirm your account." };
  }

  redirect("/dashboard");
}

export async function login(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    remember: formData.get("remember"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { email, password, remember } = parsed.data;

  // Set before signing in: the Supabase client reads it when it writes the session cookies.
  const cookieStore = await cookies();
  if (remember) {
    cookieStore.delete(SESSION_ONLY_COOKIE);
  } else {
    cookieStore.set(SESSION_ONLY_COOKIE, "1", { path: "/", sameSite: "lax" });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: "Wrong email or password, or email not confirmed." };

  redirect("/dashboard");
}

// Step 1 of a password reset: email a link that lands on /auth/reset.
export async function requestPasswordReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const origin = await getOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/reset`,
  });

  if (error) {
    console.error("Password reset email failed:", error.code ?? error.message);
    return { error: "Could not send the reset link. Wait a minute and try again." };
  }

  // Same answer whether or not the account exists.
  return { message: "If this email has an account, a reset link is on its way. Check your inbox." };
}

// Step 2: /auth/reset has already created a session from the emailed link.
export async function resetPassword(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = resetPasswordSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };

  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(SESSION_ONLY_COOKIE);
  redirect("/login");
}

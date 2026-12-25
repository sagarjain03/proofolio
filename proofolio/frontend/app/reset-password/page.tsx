import type { Metadata } from "next";
import { resetPassword } from "@/app/auth/actions";
import { AuthCard } from "@/app/auth/auth-card";
import { AuthForm, PasswordField } from "@/app/auth/form-parts";

export const metadata: Metadata = { title: "Set a new password | Proofolio" };

// proxy.ts only lets logged-in users in; the emailed link logs the user in first.
export default function ResetPasswordPage() {
  return (
    <AuthCard
      title="Set a new password"
      subtitle="Use at least 8 characters."
      footer={{ text: "Link not working?", linkText: "Get a new one", href: "/forgot-password" }}
    >
      <AuthForm action={resetPassword} submitLabel="Save password">
        <PasswordField
          label="New password"
          placeholder="Create a new password"
          autoComplete="new-password"
        />
      </AuthForm>
    </AuthCard>
  );
}

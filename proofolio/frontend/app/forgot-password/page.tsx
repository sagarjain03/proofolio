import type { Metadata } from "next";
import { Suspense } from "react";
import { requestPasswordReset } from "@/app/auth/actions";
import { AuthCard } from "@/app/auth/auth-card";
import { AuthForm, Field } from "@/app/auth/form-parts";

export const metadata: Metadata = { title: "Forgot password | Proofolio" };

export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a reset link."
      footer={{ text: "Remembered it?", linkText: "Log in", href: "/login" }}
    >
      <Suspense fallback={<ForgotPasswordForm />}>
        <ForgotPasswordFormWithError searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

// Reads searchParams (request data), so it must sit behind <Suspense>.
async function ForgotPasswordFormWithError({
  searchParams,
}: {
  searchParams: PageProps<"/forgot-password">["searchParams"];
}) {
  const { error } = await searchParams;
  const initialError =
    error === "link_invalid"
      ? "That reset link didn't work or has expired. Request a new one and open it in this same browser."
      : undefined;

  return <ForgotPasswordForm initialError={initialError} />;
}

function ForgotPasswordForm({ initialError }: { initialError?: string }) {
  return (
    <AuthForm action={requestPasswordReset} submitLabel="Send reset link" initialError={initialError}>
      <Field
        label="Email"
        icon="mail"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
      />
    </AuthForm>
  );
}

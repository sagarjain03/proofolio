import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { login } from "@/app/auth/actions";
import { AuthCard, authLinkClass } from "@/app/auth/auth-card";
import { AuthForm, Field, PasswordField } from "@/app/auth/form-parts";

export const metadata: Metadata = { title: "Log in | Proofolio" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthCard
      title="Log in to Proofolio"
      footer={{ text: "New to Proofolio?", linkText: "Create an account", href: "/signup" }}
    >
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithError searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

// Reads searchParams (request data), so it must sit behind <Suspense>.
async function LoginFormWithError({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { error } = await searchParams;
  const initialError =
    error === "confirm_failed"
      ? "Email confirmation failed or the link expired. Try logging in or sign up again."
      : undefined;

  return <LoginForm initialError={initialError} />;
}

function LoginForm({ initialError }: { initialError?: string }) {
  return (
    <AuthForm action={login} submitLabel="Log in" initialError={initialError}>
      <Field
        label="Email"
        icon="mail"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
      />
      <PasswordField placeholder="Enter your password" autoComplete="current-password" />

      <div className="flex flex-wrap items-center justify-between gap-3 text-[15px]">
        <label className="flex cursor-pointer items-center gap-3 text-[#5F665E]">
          <input
            type="checkbox"
            name="remember"
            className="size-5 cursor-pointer accent-[#496344] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#496344]"
          />
          Remember me
        </label>
        <Link href="/forgot-password" className={authLinkClass}>
          Forgot password?
        </Link>
      </div>
    </AuthForm>
  );
}

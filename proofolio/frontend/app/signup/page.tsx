import type { Metadata } from "next";
import { signup } from "@/app/auth/actions";
import { AuthCard } from "@/app/auth/auth-card";
import { AuthForm, Field, PasswordField } from "@/app/auth/form-parts";

export const metadata: Metadata = { title: "Create your account | Proofolio" };

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      subtitle="Get started with Proofolio."
      footer={{ text: "Already have an account?", linkText: "Log in", href: "/login" }}
    >
      <AuthForm action={signup} submitLabel="Create account">
        <Field
          label="Full name"
          icon="user"
          name="fullName"
          type="text"
          required
          maxLength={100}
          autoComplete="name"
          placeholder="Your full name"
        />
        <Field
          label="Email"
          icon="mail"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
        <PasswordField placeholder="Create a password" autoComplete="new-password" />
      </AuthForm>
    </AuthCard>
  );
}

import { Suspense } from "react";
import { login } from "@/app/auth/actions";
import { AuthForm } from "@/app/auth/auth-form";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<AuthForm mode="login" action={login} />}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

// Reads searchParams (request data), so it must sit behind <Suspense>.
async function LoginForm({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { error } = await searchParams;
  const initialError =
    error === "confirm_failed"
      ? "Email confirmation failed or the link expired. Try logging in or sign up again."
      : undefined;

  return <AuthForm mode="login" action={login} initialError={initialError} />;
}

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { logout } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Suspense fallback={<p>Loading...</p>}>
        <UserInfo />
      </Suspense>
      <form action={logout}>
        <button
          type="submit"
          className="rounded border border-zinc-300 px-4 py-2 dark:border-zinc-700"
        >
          Log out
        </button>
      </form>
    </main>
  );
}

// Reads the session cookie (request data), so it must sit behind <Suspense>.
async function UserInfo() {
  // Mark this as request-time work before Supabase reads the clock (Date.now()).
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  // RLS lets a user read only their own profile row.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", claims.sub)
    .maybeSingle();

  return (
    <>
      <p>
        Logged in as <strong>{claims.email}</strong>
      </p>
      <p>
        Role: <strong>{profile?.role ?? "unknown"}</strong>
      </p>
    </>
  );
}

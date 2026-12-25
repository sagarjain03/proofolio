import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/auth/actions";
import { requireConsentedUser } from "@/lib/auth";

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
// Candidates without consent are sent to /consent; admins skip it.
async function UserInfo() {
  const user = await requireConsentedUser();

  return (
    <>
      <p>
        Logged in as <strong>{user.email}</strong>
      </p>
      <p>
        Role: <strong>{user.role}</strong>
      </p>
      {user.role === "candidate" && (
        <Link href="/resume" className="rounded bg-black px-4 py-2 text-white dark:bg-white dark:text-black">
          Upload resume
        </Link>
      )}
    </>
  );
}

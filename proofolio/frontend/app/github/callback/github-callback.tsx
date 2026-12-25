"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiFetch, readApiError } from "@/lib/api";

// GitHub sends the browser here with ?code&state. We forward them to the backend
// with the user's login token; the backend checks the state belongs to this user.
export function GithubCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const [requestError, setRequestError] = useState<string | null>(null);
  const sent = useRef(false); // dev Strict Mode runs effects twice; the state is single-use

  const code = params.get("code");
  const state = params.get("state");
  const denied = params.get("error") === "access_denied";
  const missing = !denied && (!code || !state);
  const error = missing ? "GitHub did not send the expected data. Try connecting again." : requestError;

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;

    if (denied) {
      router.replace("/resume?github=cancelled");
      return;
    }
    if (!code || !state) return;

    (async () => {
      try {
        const res = await apiFetch("/github/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, state }),
        });
        if (!res.ok) return setRequestError(await readApiError(res));
        router.replace("/resume?github=connected");
      } catch (e) {
        setRequestError(e instanceof Error ? e.message : "Could not connect GitHub. Try again.");
      }
    })();
  }, [code, state, denied, router]);

  if (error) {
    return (
      <div className="mt-6 flex flex-col gap-4">
        <p role="alert" className="text-red-600">
          {error}
        </p>
        <Link href="/resume" className="text-sm underline">
          Back to your resume
        </Link>
      </div>
    );
  }
  return <p className="mt-6 text-zinc-600 dark:text-zinc-400">Connecting your GitHub account...</p>;
}

"use client";

import { useActionState } from "react";
import { logout } from "@/app/auth/actions";
import { giveConsent } from "./actions";

export function ConsentForm() {
  const [state, formAction, pending] = useActionState(giveConsent, {});

  return (
    <div className="mt-8 flex flex-col gap-4">
      <form action={formAction} className="flex flex-col gap-4">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="agree"
            required
            className="mt-1 size-4 accent-black dark:accent-white"
          />
          <span>
            I have read the above and agree that Proofolio may store and process my data as described.
          </span>
        </label>

        {state.error && (
          <p role="alert" className="text-sm text-red-600">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="self-start rounded bg-black px-5 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {pending ? "Saving..." : "Give consent"}
        </button>
      </form>

      <form action={logout}>
        <button type="submit" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          Don&apos;t agree? Log out
        </button>
      </form>
    </div>
  );
}

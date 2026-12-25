"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { apiFetch, readApiError } from "@/lib/api";

const CATEGORY_LABEL: Record<string, string> = {
  language: "Languages",
  framework: "Frameworks",
  library: "Libraries",
  database: "Databases",
  tool: "Tools",
  cloud: "Cloud",
  concept: "Concepts",
  other: "Other",
};

// Backend sends snake_case; convert to camelCase at the boundary.
const claimsSchema = z
  .object({
    skills: z.array(z.object({ name: z.string(), category: z.string(), quote: z.string() })),
    features: z.array(
      z.object({ title: z.string(), description: z.string(), skills: z.array(z.string()), quote: z.string() }),
    ),
    truncated: z.boolean(),
    stale: z.boolean(),
    updated_at: z.string(),
  })
  .transform((c) => ({
    skills: c.skills,
    features: c.features,
    truncated: c.truncated,
    stale: c.stale,
    updatedAt: c.updated_at,
  }));

type Claims = z.infer<typeof claimsSchema>;

const busySchema = z.object({ retry_after_seconds: z.number() });

// `version` changes after each resume upload, so saved claims are reloaded (and marked stale).
export function ClaimsPanel({ version }: { version: number }) {
  const [claims, setClaims] = useState<Claims | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/claims");
        if (cancelled) return;
        if (res.ok) {
          const parsed = claimsSchema.safeParse(await res.json());
          setClaims(parsed.success ? parsed.data : null);
        } else if (res.status === 404) {
          setClaims(null);
        } else {
          setError(await readApiError(res));
        }
      } catch {
        // Loading saved claims is optional; the button still works.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [version]);

  async function findSkills() {
    setError(null);
    setRunning(true);
    try {
      const res = await apiFetch("/claims", { method: "POST" });
      if (res.status === 503) {
        const body = busySchema.safeParse(await res.clone().json().catch(() => null));
        const secs = body.success ? body.data.retry_after_seconds : Number(res.headers.get("Retry-After"));
        return setError(`AI is busy. Try again in ${Number.isFinite(secs) && secs > 0 ? secs : 60} seconds.`);
      }
      if (!res.ok) return setError(await readApiError(res));
      const parsed = claimsSchema.safeParse(await res.json());
      if (!parsed.success) return setError("Unexpected response from the server.");
      setClaims(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find skills. Try again.");
    } finally {
      setRunning(false);
    }
  }

  const byCategory = new Map<string, Claims["skills"]>();
  for (const s of claims?.skills ?? []) {
    byCategory.set(s.category, [...(byCategory.get(s.category) ?? []), s]);
  }

  return (
    <section className="mt-12 border-t border-zinc-200 pt-8 dark:border-zinc-800">
      <h2 className="text-2xl font-semibold">Your skills</h2>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        AI reads your resume (without your personal details) and lists the skills and projects you mention.
      </p>

      <button
        type="button"
        onClick={findSkills}
        disabled={running}
        className="mt-4 rounded bg-black px-5 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {running ? "Reading your resume..." : "Find my skills"}
      </button>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {claims && (
        <div aria-live="polite" className="mt-6 flex flex-col gap-6">
          {claims.stale && (
            <p className="rounded bg-amber-100 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Your resume changed. Click &quot;Find my skills&quot; again.
            </p>
          )}
          {claims.truncated && (
            <p className="rounded bg-zinc-100 px-4 py-2 text-sm dark:bg-zinc-900">
              Your resume is long; only the first part was read. Skills near the end may be missing.
            </p>
          )}

          {claims.skills.length === 0 ? (
            <p className="text-sm text-zinc-500">No skills found in your resume.</p>
          ) : (
            [...byCategory].map(([category, skills]) => (
              <div key={category}>
                <h3 className="text-sm font-semibold">{CATEGORY_LABEL[category] ?? category}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {skills.map((s) => (
                    <li key={s.name}>
                      <details className="rounded border border-zinc-300 px-3 py-1 text-sm dark:border-zinc-700">
                        <summary className="cursor-pointer">{s.name}</summary>
                        <p className="mt-1 max-w-xs text-xs text-zinc-600 dark:text-zinc-400">&ldquo;{s.quote}&rdquo;</p>
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}

          {claims.features.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Things you built</h3>
              <ul className="mt-2 flex flex-col gap-3">
                {claims.features.map((f) => (
                  <li key={f.title} className="rounded border border-zinc-200 p-4 dark:border-zinc-800">
                    <p className="font-medium">{f.title}</p>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{f.description}</p>
                    {f.skills.length > 0 && <p className="mt-2 text-xs text-zinc-500">Skills: {f.skills.join(", ")}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

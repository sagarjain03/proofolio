"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { apiFetch, readApiError } from "@/lib/api";

const connectionSchema = z
  .object({ github_login: z.string(), connected_at: z.string() })
  .transform((c) => ({ login: c.github_login, connectedAt: c.connected_at }));
type Connection = z.infer<typeof connectionSchema>;

const connectSchema = z.object({ authorize_url: z.url() });

const RETURN_MESSAGES: Record<string, { text: string; ok: boolean }> = {
  connected: { text: "GitHub connected.", ok: true },
  cancelled: { text: "GitHub connection was cancelled.", ok: false },
};

export function GithubPanel() {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [actionNotice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [acted, setActed] = useState(false);

  // Message after returning from the callback page (?github=connected|cancelled),
  // shown until the user does something else here.
  const flag = useSearchParams().get("github");
  const returnNotice = !acted && flag ? (RETURN_MESSAGES[flag] ?? null) : null;
  const notice = actionNotice ?? returnNotice;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/github");
        if (cancelled) return;
        if (res.ok) {
          const parsed = connectionSchema.safeParse(await res.json());
          setConnection(parsed.success ? parsed.data : null);
        } else if (res.status !== 404) {
          setNotice({ text: await readApiError(res), ok: false });
        }
      } catch {
        // Optional on load; the button still works.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function connect() {
    setActed(true);
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiFetch("/github/connect", { method: "POST" });
      if (!res.ok) return setNotice({ text: await readApiError(res), ok: false });
      const parsed = connectSchema.safeParse(await res.json());
      if (!parsed.success || !parsed.data.authorize_url.startsWith("https://github.com/")) {
        return setNotice({ text: "Unexpected response from the server.", ok: false });
      }
      window.location.assign(parsed.data.authorize_url);
    } catch (e) {
      setNotice({ text: e instanceof Error ? e.message : "Could not start GitHub connection.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setActed(true);
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiFetch("/github", { method: "DELETE" });
      if (!res.ok) return setNotice({ text: await readApiError(res), ok: false });
      setConnection(null);
      setNotice({
        text: "GitHub disconnected. To remove access fully, revoke Proofolio in GitHub Settings → Applications.",
        ok: true,
      });
    } catch (e) {
      setNotice({ text: e instanceof Error ? e.message : "Could not disconnect.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-12 border-t border-zinc-200 pt-8 dark:border-zinc-800">
      <h2 className="text-2xl font-semibold">GitHub</h2>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Connect your GitHub account so we can find code for your skills. We only read your public repositories. We
        never write anything.
      </p>

      {notice && (
        <p role="status" className={`mt-3 text-sm ${notice.ok ? "text-green-600" : "text-red-600"}`}>
          {notice.text}
        </p>
      )}

      <div className="mt-4">
        {loading ? (
          <p className="text-sm text-zinc-500">Loading...</p>
        ) : connection ? (
          <div className="flex flex-wrap items-center gap-4">
            <p>
              Connected as{" "}
              <a
                href={`https://github.com/${encodeURIComponent(connection.login)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                @{connection.login}
              </a>
            </p>
            <button
              type="button"
              onClick={disconnect}
              disabled={busy}
              className="rounded border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-700"
            >
              Disconnect
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={connect}
            disabled={busy}
            className="rounded bg-black px-5 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {busy ? "Opening GitHub..." : "Connect GitHub"}
          </button>
        )}
      </div>
    </section>
  );
}

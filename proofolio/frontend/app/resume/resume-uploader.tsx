"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { apiFetch, readApiError } from "@/lib/api";

const MAX_BYTES = 5 * 1024 * 1024;

// Backend sends snake_case; convert to camelCase at the boundary.
const resumeSchema = z
  .object({
    file_name: z.string(),
    candidate_name: z.string().nullable(),
    page_count: z.number(),
    size_bytes: z.number(),
    preview: z.string(),
    updated_at: z.string(),
  })
  .transform((r) => ({
    fileName: r.file_name,
    candidateName: r.candidate_name,
    pageCount: r.page_count,
    sizeBytes: r.size_bytes,
    preview: r.preview,
    updatedAt: r.updated_at,
  }));

type Resume = z.infer<typeof resumeSchema>;

export function ResumeUploader({ onUploaded }: { onUploaded?: () => void }) {
  const [resume, setResume] = useState<Resume | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the current resume, if any.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/resume");
        if (cancelled) return;
        if (res.ok) {
          const parsed = resumeSchema.safeParse(await res.json());
          setResume(parsed.success ? parsed.data : null);
          if (parsed.success && parsed.data.candidateName) setName(parsed.data.candidateName);
        } else if (res.status !== 404) {
          setError(await readApiError(res));
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load your resume.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const file = new FormData(e.currentTarget).get("resume");

    // Quick checks here; the backend checks everything again.
    if (!(file instanceof File) || file.size === 0) return setError("Choose a PDF file.");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return setError("Only PDF files are allowed.");
    }
    if (file.size > MAX_BYTES) return setError("File is larger than 5 MB.");
    if (name.trim().length < 2) return setError("Enter your name as on the resume.");

    setUploading(true);
    try {
      const res = await apiFetch("/resume", {
        method: "POST",
        headers: {
          "Content-Type": "application/pdf",
          "X-File-Name": encodeURIComponent(file.name),
          "X-Candidate-Name": encodeURIComponent(name.trim()),
        },
        body: file,
      });
      if (!res.ok) return setError(await readApiError(res));
      const parsed = resumeSchema.safeParse(await res.json());
      if (!parsed.success) return setError("Unexpected response from the server.");
      setResume(parsed.data);
      onUploaded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-lg border border-zinc-200 p-6 dark:border-zinc-800">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Name as on resume
          <input
            type="text"
            name="candidateName"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
          />
          <span className="text-xs font-normal text-zinc-500">
            We remove your name, email, phone and links before any AI reads your resume.
          </span>
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          {resume ? "Replace your resume (PDF, max 5 MB, 10 pages)" : "Your resume (PDF, max 5 MB, 10 pages)"}
          <input
            type="file"
            name="resume"
            accept="application/pdf,.pdf"
            required
            className="text-sm file:mr-3 file:rounded file:border-0 file:bg-zinc-200 file:px-3 file:py-2 dark:file:bg-zinc-800"
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="self-start rounded bg-black px-5 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {uploading ? "Uploading and reading..." : "Upload resume"}
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-zinc-500">Loading your resume...</p>
      ) : resume ? (
        <section aria-live="polite">
          <h2 className="text-lg font-semibold">Uploaded resume</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {resume.fileName}, {resume.pageCount} {resume.pageCount === 1 ? "page" : "pages"},{" "}
            {(resume.sizeBytes / 1024).toFixed(0)} KB. Updated{" "}
            {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
              new Date(resume.updatedAt),
            )}
            .
          </p>
          <h3 className="mt-4 text-sm font-semibold">Text we read (first part)</h3>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded bg-zinc-100 p-4 text-sm dark:bg-zinc-900">
            {resume.preview}
          </pre>
        </section>
      ) : (
        <p className="text-sm text-zinc-500">No resume uploaded yet.</p>
      )}
    </div>
  );
}

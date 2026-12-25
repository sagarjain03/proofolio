import express, { Router } from "express";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { getAuth, requireAuth } from "./auth.js";
import { requireConsent } from "./consent.js";
import { supabaseAdmin } from "./supabase-admin.js";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const MAX_PAGES = 10;
const MAX_TEXT_CHARS = 50_000;
const MIN_TEXT_CHARS = 30;
const PREVIEW_CHARS = 600;
const BUCKET = "resumes";

// Display name only; the storage path is fixed per user.
const fileNameSchema = z
  .string()
  .min(1)
  .max(300)
  .transform((s, ctx) => {
    try {
      return decodeURIComponent(s);
    } catch {
      ctx.addIssue({ code: "custom", message: "Invalid file name" });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .string()
      .trim()
      .min(1)
      .max(200)
      .regex(/\.pdf$/i, "File must be a .pdf")
      .transform((s) => s.replace(/[\\/\u0000-\u001f]/g, "_")),
  );

// Name as on the resume; used only to remove it before AI sees the text.
const candidateNameSchema = z
  .string()
  .min(1)
  .max(400)
  .transform((s, ctx) => {
    try {
      return decodeURIComponent(s);
    } catch {
      ctx.addIssue({ code: "custom", message: "Invalid name" });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .string()
      .trim()
      .min(2, "Enter your name as on the resume.")
      .max(100, "Name is too long.")
      .regex(/^[\p{L}\s.'-]+$/u, "Name can have letters, spaces and . ' - only."),
  );

const RESUME_COLUMNS = "file_name, candidate_name, page_count, size_bytes, extracted_text, updated_at";

const resumeRowSchema = z.object({
  file_name: z.string(),
  candidate_name: z.string().nullable(),
  page_count: z.number(),
  size_bytes: z.number(),
  extracted_text: z.string(),
  updated_at: z.string(),
});

class ResumeError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Reads text only. pdf.js does not run scripts from the file (this pdf.js version has no eval path).
async function readPdf(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new ResumeError(415, "This file is not a PDF.");
  }

  let pdf;
  try {
    // Copy: pdf.js may take ownership of the array, and we still need the bytes for storage.
    pdf = await getDocumentProxy(new Uint8Array(bytes));
  } catch {
    throw new ResumeError(422, "Could not open this PDF. It may be damaged or password-protected.");
  }

  try {
    if (pdf.numPages > MAX_PAGES) {
      throw new ResumeError(422, `Resume must be ${MAX_PAGES} pages or fewer.`);
    }
    const { text } = await extractText(pdf, { mergePages: true });
    const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXT_CHARS);
    if (clean.replace(/\s/g, "").length < MIN_TEXT_CHARS) {
      throw new ResumeError(422, "We couldn't read text from this PDF. Upload a text-based PDF, not a scan.");
    }
    return { text: clean, pageCount: pdf.numPages };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

function toResponse(row: z.infer<typeof resumeRowSchema>) {
  return {
    file_name: row.file_name,
    candidate_name: row.candidate_name,
    page_count: row.page_count,
    size_bytes: row.size_bytes,
    preview: row.extracted_text.slice(0, PREVIEW_CHARS),
    updated_at: row.updated_at,
  };
}

export const resumeRouter = Router();

// Current resume of the logged-in candidate.
resumeRouter.get("/", requireAuth, requireConsent, async (_req, res) => {
  const { user, supabase } = getAuth(res);
  const { data, error } = await supabase
    .from("resumes")
    .select(RESUME_COLUMNS)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("GET /resume failed:", error.message);
    res.status(500).json({ error: "Could not load resume" });
    return;
  }
  const row = resumeRowSchema.safeParse(data);
  if (!row.success) {
    res.status(404).json({ error: "No resume uploaded yet" });
    return;
  }
  res.json(toResponse(row.data));
});

// Upload a PDF (raw body, Content-Type: application/pdf, X-File-Name: URI-encoded name).
// Auth and consent run before the body is read.
resumeRouter.post(
  "/",
  requireAuth,
  requireConsent,
  express.raw({ type: "application/pdf", limit: MAX_RESUME_BYTES }),
  async (req, res) => {
    const { user } = getAuth(res);

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(415).json({ error: "Send the file as a PDF (Content-Type: application/pdf)." });
      return;
    }
    const name = fileNameSchema.safeParse(req.get("x-file-name"));
    if (!name.success) {
      res.status(400).json({ error: name.error.issues[0]?.message ?? "Invalid file name" });
      return;
    }
    const candidateName = candidateNameSchema.safeParse(req.get("x-candidate-name"));
    if (!candidateName.success) {
      res.status(400).json({ error: candidateName.error.issues[0]?.message ?? "Enter your name as on the resume." });
      return;
    }

    const bytes: Buffer = req.body;
    let parsed;
    try {
      parsed = await readPdf(bytes);
    } catch (err) {
      if (err instanceof ResumeError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      throw err;
    }

    const filePath = `${user.id}/resume.pdf`;
    const upload = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(filePath, bytes, { contentType: "application/pdf", upsert: true });
    if (upload.error) {
      console.error("Resume storage upload failed:", upload.error.message);
      res.status(500).json({ error: "Could not save the file. Try again." });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from("resumes")
      .upsert(
        {
          user_id: user.id,
          file_path: filePath,
          file_name: name.data,
          candidate_name: candidateName.data,
          size_bytes: bytes.length,
          page_count: parsed.pageCount,
          extracted_text: parsed.text,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )
      .select(RESUME_COLUMNS)
      .single();

    const row = resumeRowSchema.safeParse(data);
    if (error || !row.success) {
      console.error("Resume row save failed:", error?.message ?? "unexpected row shape");
      res.status(500).json({ error: "Could not save the resume. Try again." });
      return;
    }

    res.status(201).json(toResponse(row.data));
  },
);

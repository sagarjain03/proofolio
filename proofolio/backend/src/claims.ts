import { Router } from "express";
import { z } from "zod";
import { AiError, AiUnavailableError } from "./ai/index.js";
import { runClaimAgent } from "./agents/claim-agent.js";
import { RedactionError } from "./agents/redact.js";
import { getAuth, requireAuth } from "./auth.js";
import { requireConsent } from "./consent.js";
import { supabaseAdmin } from "./supabase-admin.js";

const CLAIM_COLUMNS = "skills, features, provider, model, truncated, resume_updated_at, updated_at";

const skillSchema = z.object({ name: z.string(), category: z.string(), quote: z.string() });
const featureSchema = z.object({ title: z.string(), description: z.string(), skills: z.array(z.string()), quote: z.string() });

const claimsRowSchema = z.object({
  skills: z.array(skillSchema),
  features: z.array(featureSchema),
  provider: z.string(),
  model: z.string(),
  truncated: z.boolean(),
  resume_updated_at: z.string(),
  updated_at: z.string(),
});
type ClaimsRow = z.infer<typeof claimsRowSchema>;

const resumeSchema = z.object({
  extracted_text: z.string(),
  candidate_name: z.string().nullable(),
  updated_at: z.string(),
});

// Timestamps from Postgres can differ in format; compare as instants.
const sameTime = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();

function toResponse(row: ClaimsRow, resumeUpdatedAt: string | null) {
  return {
    skills: row.skills,
    features: row.features,
    provider: row.provider,
    model: row.model,
    truncated: row.truncated,
    updated_at: row.updated_at,
    stale: resumeUpdatedAt !== null && !sameTime(row.resume_updated_at, resumeUpdatedAt),
  };
}

export const claimsRouter = Router();

// Saved claims for the logged-in candidate, with stale = resume changed since.
claimsRouter.get("/", requireAuth, requireConsent, async (_req, res) => {
  const { user, supabase } = getAuth(res);
  const [claimsRes, resumeRes] = await Promise.all([
    supabase.from("resume_claims").select(CLAIM_COLUMNS).eq("user_id", user.id).maybeSingle(),
    supabase.from("resumes").select("updated_at").eq("user_id", user.id).maybeSingle(),
  ]);
  if (claimsRes.error || resumeRes.error) {
    console.error("GET /claims failed:", claimsRes.error?.message ?? resumeRes.error?.message);
    res.status(500).json({ error: "Could not load skills" });
    return;
  }
  const row = claimsRowSchema.safeParse(claimsRes.data);
  if (!row.success) {
    res.status(404).json({ error: "No skills found yet" });
    return;
  }
  res.json(toResponse(row.data, resumeRes.data?.updated_at ?? null));
});

// Run the Claim Agent on the stored resume (or return saved claims if the resume hasn't changed).
claimsRouter.post("/", requireAuth, requireConsent, async (_req, res) => {
  const { user, supabase } = getAuth(res);

  const [resumeRes, claimsRes] = await Promise.all([
    supabase.from("resumes").select("extracted_text, candidate_name, updated_at").eq("user_id", user.id).maybeSingle(),
    supabase.from("resume_claims").select(CLAIM_COLUMNS).eq("user_id", user.id).maybeSingle(),
  ]);
  if (resumeRes.error || claimsRes.error) {
    console.error("POST /claims lookup failed:", resumeRes.error?.message ?? claimsRes.error?.message);
    res.status(500).json({ error: "Could not load your resume" });
    return;
  }

  const resume = resumeSchema.safeParse(resumeRes.data);
  if (!resume.success) {
    res.status(404).json({ error: "Upload your resume first." });
    return;
  }
  if (!resume.data.candidate_name) {
    res.status(409).json({ error: "Add your name and upload your resume again." });
    return;
  }

  // Same resume as last time: no AI call.
  const saved = claimsRowSchema.safeParse(claimsRes.data);
  if (saved.success && sameTime(saved.data.resume_updated_at, resume.data.updated_at)) {
    res.json(toResponse(saved.data, resume.data.updated_at));
    return;
  }

  let result;
  try {
    result = await runClaimAgent({ resumeText: resume.data.extracted_text, candidateName: resume.data.candidate_name });
  } catch (err) {
    if (err instanceof AiUnavailableError) {
      const seconds = Math.ceil(err.retryAfterMs / 1000);
      res.set("Retry-After", String(seconds)).status(503).json({ error: "AI is busy. Try again later.", retry_after_seconds: seconds });
      return;
    }
    if (err instanceof AiError) {
      console.error(`POST /claims AI error kind=${err.kind} provider=${err.provider}`);
      res.status(502).json({ error: "AI service error. Try again later." });
      return;
    }
    if (err instanceof RedactionError) {
      res.status(422).json({ error: "We couldn't remove personal details from your resume safely, so it was not sent to AI." });
      return;
    }
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("resume_claims")
    .upsert(
      {
        user_id: user.id,
        skills: result.skills,
        features: result.features,
        provider: result.provider,
        model: result.model,
        truncated: result.truncated,
        resume_updated_at: resume.data.updated_at,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    )
    .select(CLAIM_COLUMNS)
    .single();

  const row = claimsRowSchema.safeParse(data);
  if (error || !row.success) {
    console.error("Saving claims failed:", error?.message ?? "unexpected row shape");
    res.status(500).json({ error: "Could not save your skills. Try again." });
    return;
  }
  res.json(toResponse(row.data, resume.data.updated_at));
});

import "dotenv/config";
import { z } from "zod";

// Defaults are conservative free-tier numbers; set your real limits in backend/.env.
// Model names change often: check the Groq and Gemini model pages and override here if needed.
const aiEnvSchema = z.object({
  GROQ_API_KEY: z.string().min(1),
  GEMINI_API_KEY: z.string().min(1),
  GROQ_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  // gemini-3.8-flash timed out in testing; flash-lite is fast and fine for extraction.
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  GROQ_RPM: z.coerce.number().int().positive().default(10),
  GROQ_RPD: z.coerce.number().int().positive().default(100),
  GEMINI_RPM: z.coerce.number().int().positive().default(5),
  GEMINI_RPD: z.coerce.number().int().positive().default(100),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
});

export type AiConfig = z.infer<typeof aiEnvSchema>;

let cached: AiConfig | undefined;

// Read lazily so the server and tests don't need AI keys until AI is used.
export function loadAiConfig(): AiConfig {
  if (cached) return cached;
  const parsed = aiEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // Names only, never values.
    const names = [...new Set(parsed.error.issues.map((i) => i.path.join(".")))];
    throw new Error(`Missing or invalid AI env variables in backend/.env: ${names.join(", ")}`);
  }
  cached = parsed.data;
  return cached;
}

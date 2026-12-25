import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  // Backend only. Bypasses RLS. Never log it or send it to the frontend.
  SUPABASE_SECRET_KEY: z.string().min(1),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Print only the variable names, never their values.
  const names = [...new Set(parsed.error.issues.map((i) => i.path.join(".")))];
  console.error(`Missing or invalid env variables in backend/.env: ${names.join(", ")}`);
  process.exit(1);
}

export const env = parsed.data;

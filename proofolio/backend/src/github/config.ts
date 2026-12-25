import "dotenv/config";
import { z } from "zod";
import type { GithubConfig } from "./service.js";

const schema = z.object({
  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
  // GitHub returns to the frontend page, which posts code + state with the user's login token.
  GITHUB_CALLBACK_URL: z.url().default("http://localhost:3000/github/callback"),
});

let cached: GithubConfig | undefined;

// Read lazily so the server starts without GitHub settings until GitHub is used.
export function loadGithubConfig(): GithubConfig {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((i) => i.path.join(".")))];
    throw new Error(`Missing or invalid GitHub env variables in backend/.env: ${names.join(", ")}`);
  }
  cached = {
    clientId: parsed.data.GITHUB_CLIENT_ID,
    clientSecret: parsed.data.GITHUB_CLIENT_SECRET,
    callbackUrl: parsed.data.GITHUB_CALLBACK_URL,
  };
  return cached;
}

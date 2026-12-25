import { Router } from "express";
import { z } from "zod";
import { getAuth, requireAuth } from "../auth.js";
import { requireConsent } from "../consent.js";
import { supabaseAdmin } from "../supabase-admin.js";
import { loadGithubConfig } from "./config.js";
import { createGithubService, GithubFlowError } from "./service.js";
import { supabaseGithubStore } from "./supabase-store.js";

let service: ReturnType<typeof createGithubService> | undefined;
const getService = () => (service ??= createGithubService({ config: loadGithubConfig(), store: supabaseGithubStore }));

const completeSchema = z.object({
  code: z.string().min(1).max(200),
  state: z.string().min(20).max(200),
});

const connectionSchema = z.object({ github_login: z.string(), github_user_id: z.number(), connected_at: z.string() });

const STATUS: Record<GithubFlowError["code"], number> = {
  invalid_state: 400,
  exchange_failed: 400,
  github_error: 502,
  account_taken: 409,
};

export const githubRouter = Router();

// Current connection of the logged-in candidate.
githubRouter.get("/", requireAuth, requireConsent, async (_req, res) => {
  const { user, supabase } = getAuth(res);
  const { data, error } = await supabase
    .from("github_connections")
    .select("github_login, github_user_id, connected_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    console.error("GET /github failed:", error.message);
    res.status(500).json({ error: "Could not load GitHub connection" });
    return;
  }
  const row = connectionSchema.safeParse(data);
  if (!row.success) {
    res.status(404).json({ error: "GitHub not connected" });
    return;
  }
  res.json(row.data);
});

// Step 1: returns GitHub's authorize URL with a one-time state bound to this user.
githubRouter.post("/connect", requireAuth, requireConsent, async (_req, res) => {
  const { user } = getAuth(res);
  const { authorizeUrl } = await getService().startConnect(user.id);
  res.json({ authorize_url: authorizeUrl });
});

// Step 2: the frontend callback page sends code + state with the user's login token.
// Rejected unless the state was created by this same user.
githubRouter.post("/complete", requireAuth, requireConsent, async (req, res) => {
  const body = completeSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid GitHub callback data." });
    return;
  }
  const { user } = getAuth(res);
  try {
    const result = await getService().completeConnect(user.id, body.data.code, body.data.state);
    res.json({ github_login: result.githubLogin, github_user_id: result.githubUserId });
  } catch (err) {
    if (err instanceof GithubFlowError) {
      res.status(STATUS[err.code]).json({ error: err.message, code: err.code });
      return;
    }
    throw err;
  }
});

// Disconnect: removes our record only. (The candidate can also revoke the app in GitHub settings.)
githubRouter.delete("/", requireAuth, requireConsent, async (_req, res) => {
  const { user } = getAuth(res);
  const { error } = await supabaseAdmin.from("github_connections").delete().eq("user_id", user.id);
  if (error) {
    console.error("DELETE /github failed:", error.message);
    res.status(500).json({ error: "Could not disconnect GitHub" });
    return;
  }
  res.status(204).end();
});

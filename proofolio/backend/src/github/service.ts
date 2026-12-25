import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { githubGet, type FetchFn } from "./client.js";

const STATE_TTL_MS = 10 * 60_000;
const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";

export type GithubConfig = { clientId: string; clientSecret: string; callbackUrl: string };

export type GithubStore = {
  createState(stateHash: string, userId: string, expiresAt: Date): Promise<void>;
  /** Deletes and returns true only if the state exists, belongs to userId and has not expired. */
  consumeState(stateHash: string, userId: string, now: Date): Promise<boolean>;
  saveConnection(c: { userId: string; githubUserId: number; githubLogin: string }): Promise<"ok" | "taken">;
};

export type GithubFlowErrorCode = "invalid_state" | "exchange_failed" | "github_error" | "account_taken";

export class GithubFlowError extends Error {
  constructor(readonly code: GithubFlowErrorCode, message: string) {
    super(message);
    this.name = "GithubFlowError";
  }
}

const tokenSchema = z.object({ access_token: z.string().min(1) });
const userSchema = z.object({ id: z.number().int().positive(), login: z.string().min(1) });

const hashState = (state: string) => createHash("sha256").update(state).digest("hex");

export function createGithubService(deps: {
  config: GithubConfig;
  store: GithubStore;
  fetchFn?: FetchFn;
  now?: () => number;
  log?: (line: string) => void;
}) {
  const { config, store, fetchFn = fetch, now = Date.now, log = console.info } = deps;

  // Step 1: create a one-time state bound to this user and return GitHub's authorize URL.
  async function startConnect(userId: string) {
    const state = randomBytes(32).toString("base64url");
    await store.createState(hashState(state), userId, new Date(now() + STATE_TTL_MS));

    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("client_id", config.clientId);
    url.searchParams.set("redirect_uri", config.callbackUrl);
    url.searchParams.set("state", state);
    url.searchParams.set("allow_signup", "false");
    // No "scope" parameter: the token can only read public data.
    return { authorizeUrl: url.toString() };
  }

  // Step 2: called with the logged-in user's id. The state must belong to that same user,
  // so a link started by someone else can never attach this person's GitHub to their account.
  async function completeConnect(userId: string, code: string, state: string) {
    const ok = await store.consumeState(hashState(state), userId, new Date(now()));
    if (!ok) throw new GithubFlowError("invalid_state", "This GitHub link is invalid or expired. Start again.");

    // Exchange the code for a token (the OAuth step; it writes nothing to the user's GitHub).
    let token: string;
    try {
      const res = await fetchFn(TOKEN_URL, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "Proofolio" },
        body: JSON.stringify({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          code,
          redirect_uri: config.callbackUrl,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const parsed = tokenSchema.safeParse(await res.json().catch(() => null));
      if (!res.ok || !parsed.success) throw new Error(`status ${res.status}`);
      token = parsed.data.access_token;
    } catch {
      log("[github] code exchange failed");
      throw new GithubFlowError("exchange_failed", "GitHub did not accept the sign-in. Try connecting again.");
    }

    // Read who this token belongs to. The token is used only here and then dropped.
    let user: z.infer<typeof userSchema>;
    try {
      const res = await githubGet("/user", { token, fetchFn });
      const parsed = userSchema.safeParse(await res.json().catch(() => null));
      if (!res.ok || !parsed.success) throw new Error(`status ${res.status}`);
      user = parsed.data;
    } catch {
      log("[github] reading /user failed");
      throw new GithubFlowError("github_error", "Could not read your GitHub profile. Try again.");
    }

    const saved = await store.saveConnection({ userId, githubUserId: user.id, githubLogin: user.login });
    if (saved === "taken") {
      throw new GithubFlowError("account_taken", "This GitHub account is already connected to another candidate.");
    }
    log(`[github] connected github_user_id=${user.id}`);
    return { githubUserId: user.id, githubLogin: user.login };
  }

  return { startConnect, completeConnect };
}

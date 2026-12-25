import { supabaseAdmin } from "../supabase-admin.js";
import type { GithubStore } from "./service.js";

const UNIQUE_VIOLATION = "23505";

// GitHub flow storage. Backend only (secret key): users have no access to oauth_states.
export const supabaseGithubStore: GithubStore = {
  async createState(stateHash, userId, expiresAt) {
    // Clean up this user's old states first.
    await supabaseAdmin.from("oauth_states").delete().eq("user_id", userId).lt("expires_at", new Date().toISOString());
    const { error } = await supabaseAdmin
      .from("oauth_states")
      .insert({ state_hash: stateHash, user_id: userId, provider: "github", expires_at: expiresAt.toISOString() });
    if (error) throw new Error(`oauth_states insert failed: ${error.message}`);
  },

  async consumeState(stateHash, userId, now) {
    // One atomic delete: matches only this user's unexpired state, so it can't be reused or stolen.
    const { data, error } = await supabaseAdmin
      .from("oauth_states")
      .delete()
      .eq("state_hash", stateHash)
      .eq("user_id", userId)
      .eq("provider", "github")
      .gt("expires_at", now.toISOString())
      .select("state_hash");
    if (error) throw new Error(`oauth_states delete failed: ${error.message}`);
    return (data ?? []).length === 1;
  },

  async saveConnection({ userId, githubUserId, githubLogin }) {
    const { error } = await supabaseAdmin.from("github_connections").upsert(
      { user_id: userId, github_user_id: githubUserId, github_login: githubLogin, connected_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
    if (error?.code === UNIQUE_VIOLATION) return "taken";
    if (error) throw new Error(`github_connections upsert failed: ${error.message}`);
    return "ok";
  },
};

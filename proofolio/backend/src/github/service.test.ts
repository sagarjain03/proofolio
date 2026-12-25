import { describe, expect, it } from "vitest";
import { createGithubService, GithubFlowError, type GithubStore } from "./service.js";

const config = { clientId: "cid", clientSecret: "csecret", callbackUrl: "http://localhost:3000/github/callback" };
const TOKEN = "gho_SECRET_TOKEN_123";

// In-memory store with the same rules as the Supabase one.
function memoryStore() {
  const states = new Map<string, { userId: string; expiresAt: number }>();
  const connections = new Map<string, { githubUserId: number; githubLogin: string }>();
  const store: GithubStore = {
    async createState(hash, userId, expiresAt) {
      states.set(hash, { userId, expiresAt: expiresAt.getTime() });
    },
    async consumeState(hash, userId, now) {
      const s = states.get(hash);
      if (!s || s.userId !== userId || s.expiresAt <= now.getTime()) return false;
      states.delete(hash);
      return true;
    },
    async saveConnection({ userId, githubUserId, githubLogin }) {
      for (const [uid, c] of connections) {
        if (c.githubUserId === githubUserId && uid !== userId) return "taken";
      }
      connections.set(userId, { githubUserId, githubLogin });
      return "ok";
    },
  };
  return { store, states, connections };
}

type Call = { url: string; method: string; headers: Record<string, string>; body?: string };

// Fake GitHub: token exchange + GET /user. Records every request.
function fakeGithub(user = { id: 42, login: "octo-dev" }, exchange: unknown = { access_token: TOKEN, token_type: "bearer", scope: "" }) {
  const calls: Call[] = [];
  const fetchFn = async (url: string, init?: RequestInit) => {
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      ...(typeof init?.body === "string" ? { body: init.body } : {}),
    });
    if (url === "https://github.com/login/oauth/access_token") return Response.json(exchange);
    if (url === "https://api.github.com/user") return Response.json(user);
    return new Response("not found", { status: 404 });
  };
  return { fetchFn, calls };
}

function setup(opts: { now?: () => number; github?: ReturnType<typeof fakeGithub> } = {}) {
  const mem = memoryStore();
  const gh = opts.github ?? fakeGithub();
  const logs: string[] = [];
  const service = createGithubService({
    config,
    store: mem.store,
    fetchFn: gh.fetchFn,
    now: opts.now ?? (() => 1_000_000),
    log: (l) => logs.push(l),
  });
  return { service, ...mem, ...gh, logs };
}

const stateFrom = (authorizeUrl: string) => new URL(authorizeUrl).searchParams.get("state") ?? "";

describe("startConnect", () => {
  it("builds a GitHub authorize URL with no scope and a one-time state", async () => {
    const { service, states } = setup();
    const { authorizeUrl } = await service.startConnect("user-a");
    const url = new URL(authorizeUrl);
    expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(url.searchParams.get("client_id")).toBe("cid");
    expect(url.searchParams.get("redirect_uri")).toBe(config.callbackUrl);
    expect(url.searchParams.has("scope")).toBe(false);
    expect(stateFrom(authorizeUrl).length).toBeGreaterThanOrEqual(40);
    // Only a hash is stored, never the raw state.
    expect(states.has(stateFrom(authorizeUrl))).toBe(false);
    expect(states.size).toBe(1);
  });
});

describe("completeConnect", () => {
  it("links the GitHub account for the same user who started the flow", async () => {
    const { service, connections } = setup();
    const { authorizeUrl } = await service.startConnect("user-a");
    const res = await service.completeConnect("user-a", "code-1", stateFrom(authorizeUrl));
    expect(res).toEqual({ githubUserId: 42, githubLogin: "octo-dev" });
    expect(connections.get("user-a")).toEqual({ githubUserId: 42, githubLogin: "octo-dev" });
  });

  it("rejects a state started by another user, without calling GitHub (link-sharing attack)", async () => {
    const { service, calls, connections } = setup();
    // Attacker starts the flow and sends the link to the victim.
    const { authorizeUrl } = await service.startConnect("attacker");
    const state = stateFrom(authorizeUrl);

    // Victim authorizes on GitHub; the callback runs with the victim's login.
    await expect(service.completeConnect("victim", "victim-code", state)).rejects.toMatchObject({ code: "invalid_state" });
    expect(calls).toHaveLength(0);
    expect(connections.size).toBe(0);
  });

  it("does not let another user burn someone's state", async () => {
    const { service } = setup();
    const { authorizeUrl } = await service.startConnect("user-a");
    const state = stateFrom(authorizeUrl);
    await expect(service.completeConnect("user-b", "x", state)).rejects.toBeInstanceOf(GithubFlowError);
    await expect(service.completeConnect("user-a", "code-1", state)).resolves.toMatchObject({ githubLogin: "octo-dev" });
  });

  it("allows each state only once", async () => {
    const { service } = setup();
    const { authorizeUrl } = await service.startConnect("user-a");
    const state = stateFrom(authorizeUrl);
    await service.completeConnect("user-a", "code-1", state);
    await expect(service.completeConnect("user-a", "code-2", state)).rejects.toMatchObject({ code: "invalid_state" });
  });

  it("rejects an expired state", async () => {
    let now = 1_000_000;
    const { service } = setup({ now: () => now });
    const { authorizeUrl } = await service.startConnect("user-a");
    now += 11 * 60_000;
    await expect(service.completeConnect("user-a", "code-1", stateFrom(authorizeUrl))).rejects.toMatchObject({ code: "invalid_state" });
  });

  it("reports a failed code exchange", async () => {
    const github = fakeGithub(undefined, { error: "bad_verification_code", error_description: "The code is incorrect" });
    const { service } = setup({ github });
    const { authorizeUrl } = await service.startConnect("user-a");
    await expect(service.completeConnect("user-a", "bad", stateFrom(authorizeUrl))).rejects.toMatchObject({ code: "exchange_failed" });
  });

  it("refuses a GitHub account already linked to another candidate", async () => {
    const { service } = setup();
    const a = await service.startConnect("user-a");
    await service.completeConnect("user-a", "c1", stateFrom(a.authorizeUrl));
    const b = await service.startConnect("user-b");
    await expect(service.completeConnect("user-b", "c2", stateFrom(b.authorizeUrl))).rejects.toMatchObject({ code: "account_taken" });
  });

  it("reads GitHub only with GET and never stores or logs the token", async () => {
    const { service, calls, connections, logs } = setup();
    const { authorizeUrl } = await service.startConnect("user-a");
    await service.completeConnect("user-a", "code-1", stateFrom(authorizeUrl));

    const apiCalls = calls.filter((c) => c.url.startsWith("https://api.github.com"));
    expect(apiCalls.length).toBeGreaterThan(0);
    expect(apiCalls.every((c) => c.method === "GET")).toBe(true);
    // The only non-GET request is the OAuth code exchange.
    expect(calls.filter((c) => c.method !== "GET").map((c) => c.url)).toEqual(["https://github.com/login/oauth/access_token"]);

    expect(JSON.stringify([...connections])).not.toContain(TOKEN);
    expect(logs.join("\n")).not.toContain(TOKEN);
  });
});

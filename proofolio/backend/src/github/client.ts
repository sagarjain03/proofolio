// Read-only GitHub REST client. There is deliberately no function for POST/PUT/PATCH/DELETE:
// Proofolio never writes to GitHub.

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

const API = "https://api.github.com";

export async function githubGet(path: string, opts: { token?: string; fetchFn?: FetchFn; timeoutMs?: number } = {}) {
  if (!path.startsWith("/")) throw new Error("githubGet path must start with /");
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Proofolio",
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  return (opts.fetchFn ?? fetch)(`${API}${path}`, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
  });
}

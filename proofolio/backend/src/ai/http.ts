import { AiError, type ProviderName } from "./errors.js";
import type { FetchFn } from "./types.js";

// POST JSON with a timeout. Network failures and timeouts become AiError.
export async function postJson(
  provider: ProviderName,
  fetchFn: FetchFn,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
): Promise<Response> {
  try {
    return await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new AiError("timeout", provider, `${provider} timed out after ${timeoutMs} ms`);
    }
    throw new AiError("server", provider, `${provider} network error`);
  }
}

export async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
}

// Status codes shared by both providers. Provider-specific cases are handled before this.
export function errorFromStatus(provider: ProviderName, status: number, message: string, retryAfterMs?: number) {
  if (status === 429) return new AiError("rate_limit", provider, `${provider} rate limit: ${message}`, retryAfterMs);
  if (status === 401 || status === 403) return new AiError("auth", provider, `${provider} auth failed: check the API key`);
  if (status === 413) return new AiError("too_large", provider, `${provider} request too large`);
  if (status >= 500) return new AiError("server", provider, `${provider} server error ${status}`);
  return new AiError("bad_request", provider, `${provider} bad request ${status}: ${message}`);
}

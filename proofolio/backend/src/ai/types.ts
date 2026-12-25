import type { RateLimiter } from "./rate-limiter.js";
import type { ProviderName } from "./errors.js";

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export type ChatRequest = {
  system: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
};

export type ProviderResult = {
  text: string;
  /** Provider says its quota is used up for this long (from headers). */
  blockMs?: number;
};

export type Provider = {
  name: ProviderName;
  model: string;
  limiter: RateLimiter;
  /** Throws AiError on failure. Must ask the model for a JSON object. */
  call: (req: ChatRequest) => Promise<ProviderResult>;
};

export type ProviderOptions = {
  apiKey: string;
  model: string;
  timeoutMs: number;
  fetchFn?: FetchFn;
};

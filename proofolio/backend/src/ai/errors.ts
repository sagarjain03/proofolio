export type ProviderName = "groq" | "gemini";

export type AiErrorKind =
  | "rate_limit" // 429 or our own limit reached: try later or fall back
  | "server" // 5xx or network failure: retry once, then fall back
  | "timeout"
  | "invalid_output" // response was not valid JSON or failed the schema
  | "too_large" // request too big for this provider: fall back
  | "auth" // bad or missing API key: config bug, do not fall back
  | "bad_request"; // wrong model name or request shape: config bug, do not fall back

export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    readonly provider: ProviderName,
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

// Every provider failed or is rate-limited. Routes should answer 503 with Retry-After.
export class AiUnavailableError extends Error {
  constructor(readonly retryAfterMs: number) {
    super("AI service is busy. Try again later.");
    this.name = "AiUnavailableError";
  }
}

// The only place the app talks to AI providers. Agents import generateJson from here.
import { createAiClient, type GenerateJsonRequest, type GenerateJsonResult } from "./client.js";
import { loadAiConfig } from "./config.js";
import { createGeminiCall } from "./gemini.js";
import { createGroqCall } from "./groq.js";
import { RateLimiter } from "./rate-limiter.js";

export { AiError, AiUnavailableError } from "./errors.js";
export type { GenerateJsonRequest, GenerateJsonResult } from "./client.js";

let client: ReturnType<typeof createAiClient> | undefined;

function getClient() {
  if (client) return client;
  const c = loadAiConfig();
  client = createAiClient({
    providers: [
      {
        name: "groq",
        model: c.GROQ_MODEL,
        limiter: new RateLimiter(c.GROQ_RPM, c.GROQ_RPD),
        call: createGroqCall({ apiKey: c.GROQ_API_KEY, model: c.GROQ_MODEL, timeoutMs: c.AI_TIMEOUT_MS }),
      },
      {
        name: "gemini",
        model: c.GEMINI_MODEL,
        limiter: new RateLimiter(c.GEMINI_RPM, c.GEMINI_RPD),
        call: createGeminiCall({ apiKey: c.GEMINI_API_KEY, model: c.GEMINI_MODEL, timeoutMs: c.AI_TIMEOUT_MS }),
      },
    ],
  });
  return client;
}

// Groq first, Gemini as backup. Returns schema-checked data or throws
// AiError (config problem) / AiUnavailableError (all providers busy).
export function generateJson<T>(req: GenerateJsonRequest<T>): Promise<GenerateJsonResult<T>> {
  return getClient().generateJson(req);
}

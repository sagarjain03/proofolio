import type { z } from "zod";
import { AiError, AiUnavailableError, type ProviderName } from "./errors.js";
import type { ChatRequest, Provider } from "./types.js";

const SHORT_WAIT_MS = 3_000; // retry the same provider only if it asks us to wait this little
const SERVER_RETRY_DELAY_MS = 1_000;
const DEFAULT_RATE_LIMIT_BLOCK_MS = 60_000;

export type GenerateJsonRequest<T> = ChatRequest & {
  schema: z.ZodType<T>;
  /** Try this provider first (e.g. the smoke test forcing Gemini). */
  prefer?: ProviderName;
};

export type GenerateJsonResult<T> = { data: T; provider: ProviderName; model: string };

export type Logger = (line: string) => void;

export type AiClientDeps = {
  providers: Provider[]; // in order of preference
  sleep?: (ms: number) => Promise<void>;
  log?: Logger;
};

// Models sometimes wrap JSON in ``` fences even in JSON mode.
function parseJsonText(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(trimmed);
}

export function createAiClient({ providers, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.info }: AiClientDeps) {
  async function generateJson<T>(req: GenerateJsonRequest<T>): Promise<GenerateJsonResult<T>> {
    const ordered = req.prefer
      ? [...providers.filter((p) => p.name === req.prefer), ...providers.filter((p) => p.name !== req.prefer)]
      : providers;

    for (const provider of ordered) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const slot = provider.limiter.tryAcquire();
        if (!slot.ok) {
          log(`[ai] ${provider.name} skipped: local limit, wait ${slot.retryAfterMs} ms`);
          break; // next provider
        }

        const started = Date.now();
        try {
          const result = await provider.call(req);
          if (result.blockMs) provider.limiter.blockFor(result.blockMs);

          let json: unknown;
          try {
            json = parseJsonText(result.text);
          } catch {
            throw new AiError("invalid_output", provider.name, `${provider.name} returned text that is not JSON`);
          }
          const parsed = req.schema.safeParse(json);
          if (!parsed.success) {
            // Paths and issue codes only, never the model's text (it may contain resume data).
            const where = parsed.error.issues
              .slice(0, 3)
              .map((i) => `${i.path.join(".") || "(root)"}:${i.code}`)
              .join(", ");
            throw new AiError("invalid_output", provider.name, `${provider.name} JSON did not match the schema (${where})`);
          }

          log(`[ai] ${provider.name} ok model=${provider.model} ms=${Date.now() - started}`);
          return { data: parsed.data, provider: provider.name, model: provider.model };
        } catch (err) {
          if (!(err instanceof AiError)) throw err;
          // Our own messages for these kinds never include model text or keys.
          const why = err.kind === "invalid_output" || err.kind === "too_large" ? ` why="${err.message}"` : "";
          log(`[ai] ${provider.name} failed kind=${err.kind} model=${provider.model} ms=${Date.now() - started}${why}`);

          // Config bugs: surface them instead of hiding behind the backup.
          if (err.kind === "auth" || err.kind === "bad_request") throw err;

          if (err.kind === "rate_limit") {
            const wait = err.retryAfterMs ?? DEFAULT_RATE_LIMIT_BLOCK_MS;
            if (attempt === 0 && wait <= SHORT_WAIT_MS) {
              await sleep(wait); // we wait ourselves, so no limiter block (it would block the retry)
              continue;
            }
            provider.limiter.blockFor(wait); // giving up on this provider for now
            break;
          }
          if ((err.kind === "server" || err.kind === "timeout") && attempt === 0) {
            await sleep(SERVER_RETRY_DELAY_MS);
            continue;
          }
          break; // invalid_output, too_large, or second server/timeout failure
        }
      }
    }

    const retryAfterMs = Math.max(1_000, Math.min(...providers.map((p) => p.limiter.waitMs())));
    throw new AiUnavailableError(retryAfterMs);
  }

  return { generateJson };
}

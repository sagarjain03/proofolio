import { z } from "zod";
import { AiError } from "./errors.js";
import { errorFromStatus, postJson, readJson } from "./http.js";
import { parseDurationMs } from "./rate-limiter.js";
import type { ChatRequest, ProviderOptions, ProviderResult } from "./types.js";

const URL = "https://api.groq.com/openai/v1/chat/completions";

const okSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable() }), finish_reason: z.string().nullish() }))
    .min(1),
});
const errSchema = z.object({ error: z.object({ message: z.string().optional(), code: z.string().optional() }) });

export function createGroqCall({ apiKey, model, timeoutMs, fetchFn = fetch }: ProviderOptions) {
  return async (req: ChatRequest): Promise<ProviderResult> => {
    const res = await postJson(
      "groq",
      fetchFn,
      URL,
      { Authorization: `Bearer ${apiKey}` },
      {
        model,
        messages: [
          { role: "system", content: req.system },
          { role: "user", content: req.prompt },
        ],
        response_format: { type: "json_object" },
        temperature: req.temperature ?? 0.2,
        max_completion_tokens: req.maxTokens ?? 2048,
        // gpt-oss thinks before answering; low effort leaves more tokens for the JSON.
        ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
      },
      timeoutMs,
    );

    const body = await readJson(res);

    if (!res.ok) {
      const err = errSchema.safeParse(body);
      const message = err.success ? (err.data.error.message ?? "") : "";
      // Groq answers 400 when the model fails to produce valid JSON in JSON mode.
      if (res.status === 400 && err.success && err.data.error.code === "json_validate_failed") {
        throw new AiError("invalid_output", "groq", "groq returned invalid JSON");
      }
      const retryAfterMs =
        parseDurationMs(res.headers.get("retry-after")) ??
        parseDurationMs(res.headers.get("x-ratelimit-reset-requests"));
      throw errorFromStatus("groq", res.status, message, retryAfterMs);
    }

    const ok = okSchema.safeParse(body);
    if (ok.success && ok.data.choices[0]?.finish_reason === "length") {
      throw new AiError("invalid_output", "groq", "groq output cut off at max tokens");
    }
    const text = ok.success ? ok.data.choices[0]?.message.content : null;
    if (!text) throw new AiError("invalid_output", "groq", "groq returned an empty response");

    // Daily request quota used up: stop calling Groq until it resets.
    const remaining = res.headers.get("x-ratelimit-remaining-requests");
    const blockMs = remaining === "0" ? parseDurationMs(res.headers.get("x-ratelimit-reset-requests")) : undefined;
    return blockMs === undefined ? { text } : { text, blockMs };
  };
}

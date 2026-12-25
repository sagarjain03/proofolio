import { z } from "zod";
import { AiError } from "./errors.js";
import { errorFromStatus, postJson, readJson } from "./http.js";
import { parseDurationMs } from "./rate-limiter.js";
import type { ChatRequest, ProviderOptions, ProviderResult } from "./types.js";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const okSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }).optional(),
        finishReason: z.string().optional(),
      }),
    )
    .min(1),
});
const errSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    // RetryInfo detail carries e.g. { retryDelay: "37s" } on 429.
    details: z.array(z.object({ retryDelay: z.string().optional() }).loose()).optional(),
  }),
});

export function createGeminiCall({ apiKey, model, timeoutMs, fetchFn = fetch }: ProviderOptions) {
  return async (req: ChatRequest): Promise<ProviderResult> => {
    const res = await postJson(
      "gemini",
      fetchFn,
      `${BASE}/${encodeURIComponent(model)}:generateContent`,
      { "x-goog-api-key": apiKey },
      {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: req.temperature ?? 0.2,
          maxOutputTokens: req.maxTokens ?? 2048,
        },
      },
      timeoutMs,
    );

    const body = await readJson(res);

    if (!res.ok) {
      const err = errSchema.safeParse(body);
      const message = err.success ? (err.data.error.message ?? "") : "";
      const retryDelay = err.success ? err.data.error.details?.find((d) => d.retryDelay)?.retryDelay : undefined;
      const retryAfterMs = parseDurationMs(retryDelay) ?? parseDurationMs(res.headers.get("retry-after"));
      // Gemini reports a bad API key as 400 API_KEY_INVALID.
      if (res.status === 400 && /api key/i.test(message)) {
        throw new AiError("auth", "gemini", "gemini auth failed: check the API key");
      }
      throw errorFromStatus("gemini", res.status, message, retryAfterMs);
    }

    const ok = okSchema.safeParse(body);
    if (ok.success && ok.data.candidates[0]?.finishReason === "MAX_TOKENS") {
      throw new AiError("invalid_output", "gemini", "gemini output cut off at max tokens");
    }
    const text = ok.success
      ? (ok.data.candidates[0]?.content?.parts.map((p) => p.text ?? "").join("") ?? "")
      : "";
    if (!text) throw new AiError("invalid_output", "gemini", "gemini returned an empty response");
    return { text };
  };
}

import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createAiClient } from "./client.js";
import { AiError, AiUnavailableError } from "./errors.js";
import { createGeminiCall } from "./gemini.js";
import { createGroqCall } from "./groq.js";
import { RateLimiter } from "./rate-limiter.js";
import type { FetchFn } from "./types.js";

const schema = z.object({ skills: z.array(z.string()) });
const request = { system: "Return JSON.", prompt: "List skills.", schema };

const groqOk = (content: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers });
const geminiOk = (text: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
const errorRes = (status: number, body: unknown = { error: { message: "nope" } }, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

// Fake fetch: answers each provider from its own queue and counts calls.
function setup(groq: Response[], gemini: Response[], limits = { groq: [10, 100], gemini: [10, 100] }) {
  const calls = { groq: 0, gemini: 0 };
  const fetchFn: FetchFn = async (url) => {
    const isGroq = url.includes("groq.com");
    const queue = isGroq ? groq : gemini;
    isGroq ? calls.groq++ : calls.gemini++;
    const next = queue.shift();
    if (!next) throw new Error(`unexpected ${isGroq ? "groq" : "gemini"} call`);
    return next;
  };
  const sleeps: number[] = [];
  const opts = { apiKey: "test", timeoutMs: 1_000, fetchFn };
  const client = createAiClient({
    providers: [
      { name: "groq", model: "g", limiter: new RateLimiter(limits.groq[0]!, limits.groq[1]!), call: createGroqCall({ ...opts, model: "g" }) },
      { name: "gemini", model: "m", limiter: new RateLimiter(limits.gemini[0]!, limits.gemini[1]!), call: createGeminiCall({ ...opts, model: "m" }) },
    ],
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    log: () => {},
  });
  return { client, calls, sleeps };
}

const VALID = JSON.stringify({ skills: ["React"] });

describe("generateJson", () => {
  it("uses Groq when it works", async () => {
    const { client, calls } = setup([groqOk(VALID)], []);
    const res = await client.generateJson(request);
    expect(res).toEqual({ data: { skills: ["React"] }, provider: "groq", model: "g" });
    expect(calls).toEqual({ groq: 1, gemini: 0 });
  });

  it("accepts JSON wrapped in code fences", async () => {
    const { client } = setup([groqOk("```json\n" + VALID + "\n```")], []);
    expect((await client.generateJson(request)).data).toEqual({ skills: ["React"] });
  });

  it("waits and retries Groq once on a short 429", async () => {
    const { client, calls, sleeps } = setup([errorRes(429, undefined, { "retry-after": "2" }), groqOk(VALID)], []);
    const res = await client.generateJson(request);
    expect(res.provider).toBe("groq");
    expect(sleeps).toEqual([2_000]);
    expect(calls.groq).toBe(2);
  });

  it("falls back to Gemini on a long 429", async () => {
    const { client, calls, sleeps } = setup([errorRes(429, undefined, { "retry-after": "40" })], [geminiOk(VALID)]);
    const res = await client.generateJson(request);
    expect(res.provider).toBe("gemini");
    expect(sleeps).toEqual([]);
    expect(calls).toEqual({ groq: 1, gemini: 1 });
  });

  it("retries Groq once on 5xx, then falls back", async () => {
    const { client, calls } = setup([errorRes(500), errorRes(503)], [geminiOk(VALID)]);
    const res = await client.generateJson(request);
    expect(res.provider).toBe("gemini");
    expect(calls).toEqual({ groq: 2, gemini: 1 });
  });

  it("falls back to Gemini when Groq output fails the schema", async () => {
    const { client, calls } = setup([groqOk(JSON.stringify({ wrong: true }))], [geminiOk(VALID)]);
    expect((await client.generateJson(request)).provider).toBe("gemini");
    expect(calls).toEqual({ groq: 1, gemini: 1 });
  });

  it("falls back when Groq says json_validate_failed", async () => {
    const { client } = setup([errorRes(400, { error: { code: "json_validate_failed", message: "bad json" } })], [geminiOk(VALID)]);
    expect((await client.generateJson(request)).provider).toBe("gemini");
  });

  it("does not hide a bad Groq key behind Gemini", async () => {
    const { client, calls } = setup([errorRes(401)], [geminiOk(VALID)]);
    await expect(client.generateJson(request)).rejects.toMatchObject({ kind: "auth", provider: "groq" });
    expect(calls.gemini).toBe(0);
  });

  it("treats a bad Gemini key as auth error", async () => {
    const { client } = setup([], [errorRes(400, { error: { message: "API key not valid. Please pass a valid API key." } })]);
    await expect(client.generateJson({ ...request, prefer: "gemini" })).rejects.toBeInstanceOf(AiError);
  });

  it("skips Groq without calling it when the local limit is reached", async () => {
    const { client, calls } = setup([groqOk(VALID)], [geminiOk(VALID)], { groq: [1, 100], gemini: [10, 100] });
    expect((await client.generateJson(request)).provider).toBe("groq");
    expect((await client.generateJson(request)).provider).toBe("gemini");
    expect(calls).toEqual({ groq: 1, gemini: 1 });
  });

  it("stops calling Groq when its daily quota header hits 0", async () => {
    const { client, calls } = setup(
      [groqOk(VALID, { "x-ratelimit-remaining-requests": "0", "x-ratelimit-reset-requests": "2m" })],
      [geminiOk(VALID)],
    );
    await client.generateJson(request);
    expect((await client.generateJson(request)).provider).toBe("gemini");
    expect(calls.groq).toBe(1);
  });

  it("uses Gemini first when preferred", async () => {
    const { client, calls } = setup([], [geminiOk(VALID)]);
    expect((await client.generateJson({ ...request, prefer: "gemini" })).provider).toBe("gemini");
    expect(calls.groq).toBe(0);
  });

  it("throws AiUnavailableError with a retry time when both are rate-limited", async () => {
    const { client } = setup(
      [errorRes(429, undefined, { "retry-after": "40" })],
      [errorRes(429, { error: { message: "quota", details: [{ retryDelay: "20s" }] } })],
    );
    const err = await client.generateJson(request).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AiUnavailableError);
    expect((err as AiUnavailableError).retryAfterMs).toBeGreaterThan(19_000);
    expect((err as AiUnavailableError).retryAfterMs).toBeLessThanOrEqual(20_000);
  });

  it("treats a Groq answer cut off by max tokens as invalid output and falls back", async () => {
    const cut = new Response(
      JSON.stringify({ choices: [{ message: { content: '{"skills": ["Rea' }, finish_reason: "length" }] }),
      { status: 200 },
    );
    const { client } = setup([cut], [geminiOk(VALID)]);
    expect((await client.generateJson(request)).provider).toBe("gemini");
  });

  it("treats a Gemini answer cut off by max tokens as invalid output", async () => {
    const cut = new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"skills": [' }] }, finishReason: "MAX_TOKENS" }] }),
      { status: 200 },
    );
    const { client } = setup([], [cut]);
    await expect(client.generateJson({ ...request, prefer: "gemini" })).rejects.toBeInstanceOf(AiUnavailableError);
  });

  it("logs why output was invalid, without the model's text", async () => {
    const lines: string[] = [];
    const fetchFn: FetchFn = async (url) =>
      url.includes("groq.com") ? groqOk(JSON.stringify({ skills: "SECRET-RESUME-TEXT" })) : geminiOk(VALID);
    const opts = { apiKey: "t", timeoutMs: 1_000, fetchFn };
    const client = createAiClient({
      providers: [
        { name: "groq", model: "g", limiter: new RateLimiter(10, 100), call: createGroqCall({ ...opts, model: "g" }) },
        { name: "gemini", model: "m", limiter: new RateLimiter(10, 100), call: createGeminiCall({ ...opts, model: "m" }) },
      ],
      sleep: async () => {},
      log: (l) => lines.push(l),
    });
    await client.generateJson(request);
    const failLine = lines.find((l) => l.includes("groq failed")) ?? "";
    expect(failLine).toContain("skills");
    expect(failLine).not.toContain("SECRET-RESUME-TEXT");
  });

  it("asks gpt-oss models for low reasoning effort", async () => {
    let sentBody: unknown;
    const fetchFn: FetchFn = async (_url, init) => {
      sentBody = JSON.parse(String(init?.body));
      return groqOk(VALID);
    };
    const call = createGroqCall({ apiKey: "t", model: "openai/gpt-oss-120b", timeoutMs: 1_000, fetchFn });
    await call({ system: "s", prompt: "p" });
    expect(sentBody).toMatchObject({ reasoning_effort: "low" });
  });

  it("retries on timeout and then falls back", async () => {
    let groqCalls = 0;
    const fetchFn: FetchFn = async (url) => {
      if (url.includes("groq.com")) {
        groqCalls++;
        throw Object.assign(new Error("timed out"), { name: "TimeoutError" });
      }
      return geminiOk(VALID);
    };
    const opts = { apiKey: "t", timeoutMs: 1_000, fetchFn };
    const client = createAiClient({
      providers: [
        { name: "groq", model: "g", limiter: new RateLimiter(10, 100), call: createGroqCall({ ...opts, model: "g" }) },
        { name: "gemini", model: "m", limiter: new RateLimiter(10, 100), call: createGeminiCall({ ...opts, model: "m" }) },
      ],
      sleep: async () => {},
      log: () => {},
    });
    expect((await client.generateJson(request)).provider).toBe("gemini");
    expect(groqCalls).toBe(2);
  });
});

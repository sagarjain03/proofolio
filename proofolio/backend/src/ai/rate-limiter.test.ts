import { describe, expect, it } from "vitest";
import { RateLimiter, parseDurationMs } from "./rate-limiter.js";

describe("RateLimiter", () => {
  it("blocks after the per-minute limit and frees up after a minute", () => {
    let now = 0;
    const lim = new RateLimiter(2, 100, () => now);
    expect(lim.tryAcquire().ok).toBe(true);
    expect(lim.tryAcquire().ok).toBe(true);
    const third = lim.tryAcquire();
    expect(third).toEqual({ ok: false, retryAfterMs: 60_000 });
    now = 60_001;
    expect(lim.tryAcquire().ok).toBe(true);
  });

  it("blocks after the per-day limit", () => {
    let now = 0;
    const lim = new RateLimiter(100, 3, () => now);
    for (let i = 0; i < 3; i++) {
      now += 61_000;
      expect(lim.tryAcquire().ok).toBe(true);
    }
    now += 61_000;
    const res = lim.tryAcquire();
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.retryAfterMs).toBe(61_000 + 24 * 3_600_000 - now);
  });

  it("respects blockFor", () => {
    let now = 0;
    const lim = new RateLimiter(10, 100, () => now);
    lim.blockFor(5_000);
    expect(lim.tryAcquire()).toEqual({ ok: false, retryAfterMs: 5_000 });
    now = 5_000;
    expect(lim.tryAcquire().ok).toBe(true);
  });
});

describe("parseDurationMs", () => {
  it.each([
    ["7.66s", 7_660],
    ["2m59.56s", 179_560],
    ["1h2m3s", 3_723_000],
    ["250ms", 250],
    ["30", 30_000],
  ])("parses %s", (input, ms) => {
    expect(parseDurationMs(input)).toBe(ms);
  });

  it("returns undefined for junk", () => {
    expect(parseDurationMs("soon")).toBeUndefined();
    expect(parseDurationMs(null)).toBeUndefined();
  });
});

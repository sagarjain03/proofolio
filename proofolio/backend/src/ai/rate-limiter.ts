const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export type Acquire = { ok: true } | { ok: false; retryAfterMs: number };

// In-memory limiter: rolling per-minute and per-day windows, plus a block set from a provider's 429.
// Resets on restart; fine for one backend instance.
export class RateLimiter {
  private calls: number[] = [];
  private blockedUntil = 0;

  constructor(
    private readonly perMinute: number,
    private readonly perDay: number,
    private readonly now: () => number = Date.now,
  ) {}

  tryAcquire(): Acquire {
    const wait = this.waitMs();
    if (wait > 0) return { ok: false, retryAfterMs: wait };
    this.calls.push(this.now());
    return { ok: true };
  }

  /** How long until a call would be allowed (0 = now). */
  waitMs(): number {
    const t = this.now();
    this.calls = this.calls.filter((c) => c > t - DAY);

    const waits = [Math.max(0, this.blockedUntil - t)];
    const lastMinute = this.calls.filter((c) => c > t - MINUTE);
    if (lastMinute.length >= this.perMinute) waits.push(lastMinute[0]! + MINUTE - t);
    if (this.calls.length >= this.perDay) waits.push(this.calls[0]! + DAY - t);
    return Math.max(...waits);
  }

  /** Stop calls for a while, e.g. after the provider says 429. */
  blockFor(ms: number) {
    this.blockedUntil = Math.max(this.blockedUntil, this.now() + ms);
  }
}

// Parses durations like "7.66s", "2m59.56s", "1h2m3s", "250ms" into milliseconds.
export function parseDurationMs(value: string | null | undefined): number | undefined {
  if (!value) return undefined;
  const v = value.trim();
  if (/^\d+(\.\d+)?$/.test(v)) return Math.ceil(Number(v) * 1000); // plain seconds
  const re = /(\d+(?:\.\d+)?)(ms|h|m|s)/g;
  let total = 0;
  let matched = "";
  for (const m of v.matchAll(re)) {
    const n = Number(m[1]);
    total += m[2] === "h" ? n * 3_600_000 : m[2] === "m" ? n * MINUTE : m[2] === "s" ? n * 1000 : n;
    matched += m[0];
  }
  return matched === v ? Math.ceil(total) : undefined;
}

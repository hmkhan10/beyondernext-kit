/**
 * Minimal in-memory rate limiter.
 *
 * Fixed-window counters keyed by whatever string the caller passes (usually
 * IP + route). State lives in this module's Map, so it is per-process: in
 * dev that covers everything, in production each instance/isolate keeps its
 * own counts. Good enough to blunt brute-force bursts; swap for a shared
 * store (Redis, Upstash) if you run more than one instance.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export const RATE_LIMIT = 10;
export const RATE_WINDOW_MS = 60_000;

// Drop expired entries once the map gets big, so a flood of unique keys
// cannot grow it forever.
const MAX_BUCKETS = 10_000;

export function isRateLimited(
  key: string,
  limit: number = RATE_LIMIT,
  windowMs: number = RATE_WINDOW_MS
): boolean {
  const now = Date.now();

  if (buckets.size > MAX_BUCKETS) {
    for (const [k, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(k);
    }
  }

  const entry = buckets.get(key);

  if (!entry || now > entry.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  if (entry.count >= limit) {
    return true;
  }

  entry.count += 1;
  return false;
}

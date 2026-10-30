import type { Ratelimit } from '@upstash/ratelimit';

/**
 * Rate limiting with two backends behind one `isRateLimited()` call.
 *
 * 1. Shared store (production). Set UPSTASH_REDIS_REST_URL and
 *    UPSTASH_REDIS_REST_TOKEN and counters live in Redis, so every
 *    serverless instance reads the same budget.
 *
 * 2. In-memory Map (development fallback). Counters live in this module.
 *
 *    WARNING: the in-memory Map is per process. On Vercel each isolate keeps
 *    its own counts, so the effective budget is 10 requests per window per
 *    instance instead of 10 total, and horizontal scaling multiplies it. It
 *    also cannot be trusted behind a proxy that lets clients rewrite
 *    X-Forwarded-For. Good enough for `npm run dev`, never a real defence in
 *    production. Set the Upstash variables before you deploy.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export const RATE_LIMIT = 10;
export const RATE_WINDOW_MS = 60_000;

// Drop expired entries once the map gets big, so a flood of unique keys
// cannot grow it forever.
const MAX_BUCKETS = 10_000;

// One Ratelimit instance per (limit, window) pair, created on first use.
// The package is imported dynamically so installs without the Upstash
// variables never pay for it in the middleware bundle.
const sharedLimiters = new Map<string, Promise<Ratelimit>>();

function sharedLimiter(limit: number, windowMs: number): Promise<Ratelimit> {
  const cacheKey = `${limit}:${windowMs}`;
  const cached = sharedLimiters.get(cacheKey);
  if (cached) return cached;

  const created = (async () => {
    const [{ Ratelimit: Limiter }, { Redis }] = await Promise.all([
      import('@upstash/ratelimit'),
      import('@upstash/redis'),
    ]);
    return new Limiter({
      redis: Redis.fromEnv(),
      limiter: Limiter.slidingWindow(limit, `${windowMs / 1000} s`),
      prefix: 'kit:ratelimit',
    });
  })();

  sharedLimiters.set(cacheKey, created);
  return created;
}

function hasSharedStore(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

function inMemoryLimited(key: string, limit: number, windowMs: number): boolean {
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

export async function isRateLimited(
  key: string,
  limit: number = RATE_LIMIT,
  windowMs: number = RATE_WINDOW_MS
): Promise<boolean> {
  if (hasSharedStore()) {
    try {
      const limiter = await sharedLimiter(limit, windowMs);
      const { success } = await limiter.limit(key);
      return !success;
    } catch (err) {
      // A broken Redis must not turn into an open door. Fall through to the
      // per-process counter so the caller still gets throttled.
      console.error('[rate-limit] shared store unavailable, using memory:', err);
    }
  }

  return inMemoryLimited(key, limit, windowMs);
}

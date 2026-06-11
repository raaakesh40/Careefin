/**
 * Simple in-memory rate limiter for Next.js API routes.
 * Keyed by IP address. For production at scale, swap backing store for Redis.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const store = new Map<string, Bucket>();

interface RateLimitOptions {
  windowMs: number;
  max: number;
}

export interface RateLimitResult {
  limited: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(key: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  let bucket = store.get(key);

  if (!bucket || now > bucket.resetAt) {
    bucket = { count: 0, resetAt: now + opts.windowMs };
    store.set(key, bucket);
  }

  bucket.count += 1;

  const limited = bucket.count > opts.max;
  const remaining = Math.max(0, opts.max - bucket.count);

  return { limited, remaining, resetAt: bucket.resetAt };
}

/** Extract best-effort client IP from Next.js request headers */
export function getClientIp(request: Request): string {
  const forwarded = (request.headers as Headers).get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

// Prune stale entries every 10 minutes to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of store.entries()) {
    if (now > bucket.resetAt) store.delete(key);
  }
}, 10 * 60 * 1000);

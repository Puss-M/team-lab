/**
 * In-process attempt limiter.
 *
 * The site runs as a single Node process, so a Map is enough to stop online
 * password guessing and invite-code brute force. It resets on restart, which is
 * the accepted trade-off: no Redis, no extra service to keep alive.
 *
 * Deliberately free of Next.js imports so it can run under `node --test`.
 *
 * It is only ever called from server actions, never from a client bundle, so it
 * needs no `server-only` marker; that marker would break the test runner.
 */

type Bucket = { hits: number[]; blockedUntil?: number };

const buckets = new Map<string, Bucket>();

const MAX_KEYS = 5_000;

function sweep(now: number) {
  if (buckets.size <= MAX_KEYS) return;
  for (const [key, bucket] of buckets) {
    const fresh = bucket.hits.filter((at) => now - at < 60 * 60 * 1000);
    if (fresh.length === 0 && (bucket.blockedUntil ?? 0) < now) {
      buckets.delete(key);
    } else {
      bucket.hits = fresh;
    }
    if (buckets.size <= MAX_KEYS) break;
  }
}

export type LimitResult = { ok: true } | { ok: false; retryAfterMs: number };

/**
 * Records one attempt for `key`. Returns ok until `limit` attempts land inside
 * `windowMs`, then blocks for `blockMs`.
 */
export function hit(
  key: string,
  { limit, windowMs, blockMs = windowMs }: { limit: number; windowMs: number; blockMs?: number }
): LimitResult {
  const now = Date.now();
  sweep(now);

  const bucket = buckets.get(key) ?? { hits: [] };
  if (bucket.blockedUntil && bucket.blockedUntil > now) {
    buckets.set(key, bucket);
    return { ok: false, retryAfterMs: bucket.blockedUntil - now };
  }

  bucket.hits = bucket.hits.filter((at) => now - at < windowMs);
  bucket.hits.push(now);

  if (bucket.hits.length > limit) {
    bucket.blockedUntil = now + blockMs;
    bucket.hits = [];
    buckets.set(key, bucket);
    return { ok: false, retryAfterMs: blockMs };
  }

  buckets.set(key, bucket);
  return { ok: true };
}

/** Clears the counter after a successful login. */
export function reset(key: string) {
  buckets.delete(key);
}

export function humanRetry(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return minutes >= 60
    ? `${Math.ceil(minutes / 60)} 小时`
    : `${minutes} 分钟`;
}

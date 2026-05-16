/**
 * rate-limit.ts — Simple in-memory sliding-window rate limiter.
 *
 * Suitable for single-process deployments (SQLite/single-server).
 * For multi-process deployments, back this with Redis instead.
 *
 * Usage:
 *   const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });
 *   const result = limiter.check(identifier);
 *   if (!result.allowed) return NextResponse.json({ ... }, { status: 429 });
 */

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number; // unix ms
};

type WindowEntry = {
  hits: number[];   // timestamps of requests within the window
  resetAt: number;  // when the window started
};

type RateLimiterOptions = {
  windowMs: number; // window size in milliseconds
  max: number;      // max requests allowed per window
};

type RateLimiter = {
  check(identifier: string): RateLimitResult;
  reset(identifier: string): void;
};

/** Prune old entries every 5 minutes to prevent unbounded memory growth */
const PRUNE_INTERVAL_MS = 5 * 60 * 1000;

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const { windowMs, max } = options;
  const store = new Map<string, WindowEntry>();

  let lastPruned = Date.now();

  function prune(): void {
    const now = Date.now();
    if (now - lastPruned < PRUNE_INTERVAL_MS) return;
    const cutoff = now - windowMs;
    for (const [key, entry] of store) {
      const active = entry.hits.filter((t) => t > cutoff);
      if (active.length === 0) {
        store.delete(key);
      } else {
        entry.hits = active;
      }
    }
    lastPruned = now;
  }

  return {
    check(identifier: string): RateLimitResult {
      prune();

      const now = Date.now();
      const cutoff = now - windowMs;
      let entry = store.get(identifier);

      if (!entry) {
        entry = { hits: [], resetAt: now + windowMs };
        store.set(identifier, entry);
      }

      // Slide the window: drop timestamps older than the window
      entry.hits = entry.hits.filter((t) => t > cutoff);

      if (entry.hits.length >= max) {
        return {
          allowed: false,
          remaining: 0,
          resetAt: entry.hits[0] + windowMs, // oldest hit + window = reset time
        };
      }

      entry.hits.push(now);
      return {
        allowed: true,
        remaining: max - entry.hits.length,
        resetAt: entry.hits[0] + windowMs,
      };
    },

    reset(identifier: string): void {
      store.delete(identifier);
    },
  };
}

// ── Pre-configured limiters ───────────────────────────────────────────────────

/** Login: 10 attempts per 15 minutes per IP */
export const loginRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });

/** Registration: 5 attempts per hour per IP */
export const registrationRateLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });

/** Public tracking: 60 requests per minute per IP */
export const trackingRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 60 });

/** Dispatch actions: 30 per minute per org */
export const dispatchRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30 });

/** Settlement/finance actions: 20 per minute per org */
export const financeRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20 });

/**
 * Returns the rate-limit identifier for a request.
 * Uses the forwarded IP or falls back to a static sentinel.
 */
export function getRateLimitId(request: Request, prefix: string = ''): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  return prefix ? `${prefix}:${ip}` : ip;
}

/**
 * Applies rate-limit headers to a Response (RFC 6585 / draft-ietf-httpapi-ratelimit).
 */
export function applyRateLimitHeaders(
  headers: Headers,
  result: RateLimitResult,
  max: number,
): void {
  headers.set('X-RateLimit-Limit', String(max));
  headers.set('X-RateLimit-Remaining', String(result.remaining));
  headers.set('X-RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)));
  if (!result.allowed) {
    headers.set('Retry-After', String(Math.ceil((result.resetAt - Date.now()) / 1000)));
  }
}

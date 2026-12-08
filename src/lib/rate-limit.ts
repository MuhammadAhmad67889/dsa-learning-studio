/**
 * In-memory token bucket rate limiting.
 *
 * Single-instance only: the buckets live in this process's memory, so a
 * second server instance would have its own counts. That is fine for a
 * first version on one server; a multi-instance deploy needs a shared
 * store (for example Redis) behind the same interface.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds to wait before retrying when blocked. */
  retryAfterSeconds: number;
}

export class TokenBucketRateLimiter {
  private buckets = new Map<string, { tokens: number; lastRefillMs: number }>();
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  check(key: string, limit: number, windowMs: number): RateLimitResult {
    const nowMs = this.now();
    const bucket = this.buckets.get(key) ?? {
      tokens: limit,
      lastRefillMs: nowMs,
    };
    // Refill steadily: a full window restores the whole limit.
    const elapsedMs = Math.max(0, nowMs - bucket.lastRefillMs);
    bucket.tokens = Math.min(
      limit,
      bucket.tokens + (elapsedMs / windowMs) * limit
    );
    bucket.lastRefillMs = nowMs;
    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      this.buckets.set(key, bucket);
      return {
        allowed: true,
        remaining: Math.floor(bucket.tokens),
        retryAfterSeconds: 0,
      };
    }
    this.buckets.set(key, bucket);
    const retryAfterSeconds = Math.ceil(
      ((1 - bucket.tokens) / limit) * (windowMs / 1000)
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  reset(): void {
    this.buckets.clear();
  }
}

/** Shared limiter for the running server (proxy + route handlers). */
export const apiRateLimiter = new TokenBucketRateLimiter();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  return apiRateLimiter.check(key, limit, windowMs);
}

/** Per-endpoint limits. Login is tight because it guards passwords. */
export const LOGIN_RATE_LIMIT = { limit: 5, windowMs: 15 * 60 * 1000 };
export const REGISTER_RATE_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 };
export const PASSWORD_RESET_RATE_LIMIT = {
  limit: 3,
  windowMs: 60 * 60 * 1000,
};
export const GENERIC_API_RATE_LIMIT = { limit: 100, windowMs: 60 * 1000 };
export const ADMIN_API_RATE_LIMIT = { limit: 60, windowMs: 60 * 1000 };
/** Lesson writes (complete / uncomplete / bookmark): generous, but
 * bounded per IP so a script cannot hammer progress endpoints. */
export const LESSON_WRITE_RATE_LIMIT = { limit: 60, windowMs: 60 * 1000 };
/** Quiz submissions: at most 5 attempts per quiz per user per hour, so
 * a script cannot brute-force the answers one index at a time. */
export const QUIZ_SUBMIT_RATE_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 };

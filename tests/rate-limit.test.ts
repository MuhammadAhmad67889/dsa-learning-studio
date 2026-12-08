import { describe, expect, it } from "vitest";
import { TokenBucketRateLimiter } from "../src/lib/rate-limit";

describe("token bucket rate limiter", () => {
  it("blocks after the limit is reached, with a retry delay", () => {
    const limiter = new TokenBucketRateLimiter();
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.check("login:1.2.3.4", 5, 15 * 60 * 1000).allowed).toBe(
        true
      );
    }
    const blocked = limiter.check("login:1.2.3.4", 5, 15 * 60 * 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("refills after the window passes", () => {
    let now = 0;
    const limiter = new TokenBucketRateLimiter(() => now);
    expect(limiter.check("key", 2, 1000).allowed).toBe(true);
    expect(limiter.check("key", 2, 1000).allowed).toBe(true);
    expect(limiter.check("key", 2, 1000).allowed).toBe(false);
    now += 1000;
    expect(limiter.check("key", 2, 1000).allowed).toBe(true);
  });

  it("refills gradually, not all at once", () => {
    let now = 0;
    const limiter = new TokenBucketRateLimiter(() => now);
    expect(limiter.check("key", 4, 4000).allowed).toBe(true);
    expect(limiter.check("key", 4, 4000).allowed).toBe(true);
    expect(limiter.check("key", 4, 4000).allowed).toBe(true);
    expect(limiter.check("key", 4, 4000).allowed).toBe(true);
    expect(limiter.check("key", 4, 4000).allowed).toBe(false);
    now += 1000; // a quarter of the window: one token back
    expect(limiter.check("key", 4, 4000).allowed).toBe(true);
    expect(limiter.check("key", 4, 4000).allowed).toBe(false);
  });

  it("tracks keys independently", () => {
    const limiter = new TokenBucketRateLimiter();
    expect(limiter.check("a", 1, 60_000).allowed).toBe(true);
    expect(limiter.check("a", 1, 60_000).allowed).toBe(false);
    expect(limiter.check("b", 1, 60_000).allowed).toBe(true);
  });
});

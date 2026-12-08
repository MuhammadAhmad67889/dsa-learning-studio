// Security headers and session-cookie configuration check.
// Reads the real config (next.config.ts) and the real proxy source
// instead of guessing: if a header is removed from the config, this
// test fails. No live server or database is needed.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { buildSessionCookie } from "../src/lib/session";

describe("security headers and config", () => {
  it("next.config.ts sets the static security headers", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const rules = await nextConfig.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    const byKey = new Map(
      rules[0].headers.map((header) => [header.key, header.value])
    );
    expect(byKey.get("Strict-Transport-Security")).toContain("max-age=63072000");
    expect(byKey.get("Strict-Transport-Security")).toContain("includeSubDomains");
    expect(byKey.get("X-Content-Type-Options")).toBe("nosniff");
    expect(byKey.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(byKey.get("X-Frame-Options")).toBe("DENY");
    expect(byKey.get("Permissions-Policy")).toContain("camera=()");
    expect(byKey.get("Permissions-Policy")).toContain("microphone=()");
    expect(byKey.get("Permissions-Policy")).toContain("geolocation=()");
  });

  it("next.config.ts disables the X-Powered-By header", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("the proxy sets a Content-Security-Policy that blocks framing and plugins", () => {
    const source = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
    expect(source).toContain("Content-Security-Policy");
    expect(source).toContain("frame-ancestors 'none'");
    expect(source).toContain("object-src 'none'");
    expect(source).toContain("default-src 'self'");
    expect(source).toContain("base-uri 'self'");
    expect(source).toContain("form-action 'self'");
    // Honest gap, documented in the proxy itself: the policy still
    // allows 'unsafe-inline' for scripts and styles, because Next.js
    // renders inline scripts and styles for hydration. A nonce-based
    // policy is the named follow-up; this test pins the current state
    // so the gap cannot silently widen or be forgotten.
    expect(source).toContain("'unsafe-inline'");
  });

  it("the proxy runs CSRF and rate-limit checks on every API request", () => {
    const source = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
    expect(source).toContain("isCsrfValid");
    expect(source).toContain("checkRateLimit");
    expect(source).toContain("/api/");
    expect(source).toContain("429");
    expect(source).toContain("403");
  });

  it("the session cookie is HttpOnly, SameSite=Lax and path-scoped", () => {
    const cookie = buildSessionCookie("test-token-value");
    expect(cookie).toContain("dsa_session=test-token-value");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=");
  });
});

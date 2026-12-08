import { describe, expect, it } from "vitest";
import { isCsrfValid, tokensMatch } from "../src/lib/csrf";

const APP_URL = "http://localhost:3000";

function check(overrides: {
  method?: string;
  origin?: string | null;
  cookieToken?: string | null;
  headerToken?: string | null;
}): boolean {
  return isCsrfValid({
    method: overrides.method ?? "POST",
    origin: overrides.origin !== undefined ? overrides.origin : null,
    cookieToken:
      overrides.cookieToken !== undefined ? overrides.cookieToken : "token-abc",
    headerToken:
      overrides.headerToken !== undefined ? overrides.headerToken : "token-abc",
    appUrl: APP_URL,
  });
}

describe("CSRF checks", () => {
  it("lets safe methods through without any token", () => {
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      expect(
        check({ method, cookieToken: null, headerToken: null })
      ).toBe(true);
    }
  });

  it("accepts a matching double-submit token", () => {
    expect(check({})).toBe(true);
    expect(check({ origin: APP_URL })).toBe(true);
  });

  it("rejects a state-changing request with a missing token", () => {
    expect(check({ cookieToken: null })).toBe(false);
    expect(check({ headerToken: null })).toBe(false);
    expect(check({ cookieToken: null, headerToken: null })).toBe(false);
  });

  it("rejects a token that does not match the cookie", () => {
    expect(check({ headerToken: "token-xyz" })).toBe(false);
  });

  it("rejects a cross-origin request even with a matching token", () => {
    expect(check({ origin: "https://evil.example.com" })).toBe(false);
  });

  it("rejects an unparseable Origin header", () => {
    expect(check({ origin: "not a url" })).toBe(false);
  });
});

describe("token comparison", () => {
  it("matches equal tokens and nothing else", () => {
    expect(tokensMatch("abc123", "abc123")).toBe(true);
    expect(tokensMatch("abc123", "abc124")).toBe(false);
    expect(tokensMatch("abc", "abcd")).toBe(false);
    expect(tokensMatch("", "")).toBe(true);
  });
});

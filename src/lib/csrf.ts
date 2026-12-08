import { randomBytes, timingSafeEqual } from "node:crypto";

/**
 * CSRF protection, two layers:
 * 1. Origin check — when a state-changing request carries an Origin
 *    header, it must match the app's own URL.
 * 2. Double-submit token — the browser holds a random token in a cookie
 *    and must send the same value back in the x-csrf-token header. A
 *    cross-site form cannot read the cookie, so it cannot send the header.
 */

export const CSRF_COOKIE_NAME = "dsa_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * The CSRF cookie is readable by page JavaScript on purpose — the page
 * has to copy the token into a header. It is not a secret on its own;
 * the protection comes from the attacker site being unable to read it.
 */
export function buildCsrfCookie(token: string): string {
  const parts = [
    `${CSRF_COOKIE_NAME}=${token}`,
    "SameSite=Lax",
    "Path=/",
    "Max-Age=86400",
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function tokensMatch(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export interface CsrfCheckInput {
  method: string;
  origin: string | null;
  cookieToken: string | null;
  headerToken: string | null;
  appUrl: string;
}

/** Pure check, so tests can exercise it without a server. */
export function isCsrfValid(input: CsrfCheckInput): boolean {
  if (SAFE_METHODS.has(input.method.toUpperCase())) {
    return true;
  }
  if (input.origin !== null && input.origin.length > 0) {
    let origin: URL;
    let app: URL;
    try {
      origin = new URL(input.origin);
      app = new URL(input.appUrl);
    } catch {
      return false;
    }
    if (origin.origin !== app.origin) {
      return false;
    }
  }
  if (!input.cookieToken || !input.headerToken) {
    return false;
  }
  return tokensMatch(input.cookieToken, input.headerToken);
}

/** Reads one cookie value out of a Cookie header. */
export function getCookieValue(
  cookieHeader: string | null,
  name: string
): string | null {
  if (!cookieHeader) {
    return null;
  }
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      const value = trimmed.slice(name.length + 1);
      return value.length > 0 ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

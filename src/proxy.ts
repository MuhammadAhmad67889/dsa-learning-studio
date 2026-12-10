import { NextResponse, type NextRequest } from "next/server";
import {
  CSRF_COOKIE_NAME,
  buildCsrfCookie,
  generateCsrfToken,
  getCookieValue,
  isCsrfValid,
} from "@/lib/csrf";
import {
  GENERIC_API_RATE_LIMIT,
  checkRateLimit,
} from "@/lib/rate-limit";

/**
 * Runs before every page and API route (Next.js 16 `proxy`, the file
 * formerly called middleware; it runs on the Node.js runtime).
 *
 * It does three things, none of which is a security boundary on its own:
 * - sets a Content-Security-Policy for every response (see the note in
 *   the proxy function about why it allows 'unsafe-inline');
 * - CSRF protection for state-changing API requests (Origin check plus
 *   the double-submit cookie/header token);
 * - a generic API rate limit. The real auth boundary is the session and
 *   validation checks inside each route handler.
 */
export function proxy(request: NextRequest): NextResponse {
  // Content-Security-Policy. Note the 'unsafe-inline' entries: Next.js
  // itself renders inline scripts and styles for hydration and route
  // data, so a nonce-free 'self'-only policy would block the app's own
  // pages. A per-request nonce policy (which needs every page rendered
  // dynamically so Next.js can attach the nonce) is the stricter
  // follow-up; see the README security notes.
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    // Guest sample runs execute in a blob Web Worker in the visitor's
    // own browser; connect-src below still limits what it can reach.
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", csp);

  // Hand out the CSRF cookie on GETs when the browser does not have one.
  if (
    request.method === "GET" &&
    !getCookieValue(request.headers.get("cookie"), CSRF_COOKIE_NAME)
  ) {
    response.headers.append(
      "Set-Cookie",
      buildCsrfCookie(generateCsrfToken())
    );
  }

  if (request.nextUrl.pathname.startsWith("/api/")) {
    const csrfOk = isCsrfValid({
      method: request.method,
      origin: request.headers.get("origin"),
      cookieToken: getCookieValue(
        request.headers.get("cookie"),
        CSRF_COOKIE_NAME
      ),
      headerToken: request.headers.get("x-csrf-token"),
      appUrl: process.env.APP_URL ?? "http://localhost:3000",
    });
    if (!csrfOk) {
      return new NextResponse(
        JSON.stringify({ error: "Request rejected: CSRF check failed." }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json",
            "Content-Security-Policy": csp,
          },
        }
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip = forwardedFor
      ? forwardedFor.split(",")[0].trim()
      : "unknown";
    const limit = checkRateLimit(
      `api:${ip}`,
      GENERIC_API_RATE_LIMIT.limit,
      GENERIC_API_RATE_LIMIT.windowMs
    );
    if (!limit.allowed) {
      const blocked = new NextResponse(
        JSON.stringify({ error: "Too many requests. Please try again later." }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Content-Security-Policy": csp,
          },
        }
      );
      blocked.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return blocked;
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

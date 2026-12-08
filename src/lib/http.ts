import { NextResponse } from "next/server";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "./session";
import {
  RequestBodyTooLargeError,
  ValidationError,
  assertNoUnknownFields,
  checkBodySize,
  isPlainObject,
} from "./validate";

/**
 * Shared helpers for API route handlers: reading a bounded JSON body,
 * turning thrown errors into safe responses, and reading request metadata
 * for audit logging. Error responses never include internal details.
 */

export interface RequestMeta {
  ip: string;
  userAgent: string;
}

export function getRequestMeta(request: Request): RequestMeta {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor
    ? forwardedFor.split(",")[0].trim()
    : (request.headers.get("x-real-ip") ?? "unknown");
  return {
    ip: ip.length > 0 ? ip : "unknown",
    userAgent: request.headers.get("user-agent") ?? "unknown",
  };
}

/** Reads page/pageSize from a query string, clamped to sane values. */
export function parsePagination(
  params: URLSearchParams
): { page: number; pageSize: number } {
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  const pageSize = Number.parseInt(params.get("pageSize") ?? "25", 10);
  return {
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize:
      Number.isFinite(pageSize) && pageSize > 0
        ? Math.min(pageSize, 100)
        : 25,
  };
}

/** Reads the audit-filter query params shared by the admin endpoints. */
export function parseAuditFilters(params: URLSearchParams): {
  from?: Date;
  to?: Date;
  type?: string;
  severity?: string;
  userId?: string;
  outcome?: string;
} {
  const filters: {
    from?: Date;
    to?: Date;
    type?: string;
    severity?: string;
    userId?: string;
    outcome?: string;
  } = {};
  const from = params.get("from");
  if (from) {
    const date = new Date(from);
    if (!Number.isNaN(date.getTime())) {
      filters.from = date;
    }
  }
  const to = params.get("to");
  if (to) {
    const date = new Date(to);
    if (!Number.isNaN(date.getTime())) {
      filters.to = date;
    }
  }
  const type = params.get("type");
  if (type) {
    filters.type = type;
  }
  const severity = params.get("severity");
  if (severity) {
    filters.severity = severity;
  }
  const userId = params.get("userId");
  if (userId) {
    filters.userId = userId;
  }
  const outcome = params.get("outcome");
  if (outcome) {
    filters.outcome = outcome;
  }
  return filters;
}

/**
 * Reads a JSON body, enforces the 100 KB size limit, and rejects unknown
 * fields against the endpoint's allow-list.
 */
export async function readJsonBody(
  request: Request,
  allowedFields: string[]
): Promise<Record<string, unknown>> {
  const text = await request.text();
  checkBodySize(text);
  let parsed: unknown;
  try {
    parsed = text.length === 0 ? {} : JSON.parse(text);
  } catch {
    throw new ValidationError(["Request body must be valid JSON."]);
  }
  if (!isPlainObject(parsed)) {
    throw new ValidationError(["Request body must be a JSON object."]);
  }
  assertNoUnknownFields(parsed, allowedFields);
  return parsed;
}

export function errorResponse(error: unknown): NextResponse {
  // Next.js throws this during prerendering when a route reads request
  // data; it must reach Next.js untouched so the route stays dynamic.
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    (error as { digest?: unknown }).digest === "NEXT_PRERENDER_INTERRUPTED"
  ) {
    throw error;
  }
  if (error instanceof ValidationError) {
    return NextResponse.json(
      { error: error.problems.join(" ") },
      { status: 400 }
    );
  }
  if (error instanceof RequestBodyTooLargeError) {
    return NextResponse.json({ error: error.message }, { status: 413 });
  }
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  // Service errors that carry their own client status (for example a
  // lesson lookup that finds nothing) are answered with that status.
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof (error as { status: unknown }).status === "number"
  ) {
    const status = (error as { status: number }).status;
    if (status >= 400 && status < 500) {
      const message =
        error instanceof Error ? error.message : "Request failed.";
      return NextResponse.json({ error: message }, { status });
    }
  }
  // Anything else is a server bug: log it, but tell the caller nothing
  // more than that something went wrong.
  console.error("API error:", error);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}

/** Runs a handler and converts any thrown error into a safe response. */
export async function handleApi(
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    return errorResponse(error);
  }
}

/** Attaches the session cookie to a response. */
export function setSessionCookie(
  response: NextResponse,
  token: string
): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Clears the session cookie on a response. */
export function clearSessionCookieOn(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

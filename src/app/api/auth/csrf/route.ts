import { NextResponse } from "next/server";
import { CSRF_COOKIE_NAME, generateCsrfToken } from "@/lib/csrf";
import { handleApi } from "@/lib/http";

/**
 * Hands the page its CSRF token. The proxy normally sets the matching
 * cookie on GET responses already; this endpoint returns the same value
 * so the page can send it back in the x-csrf-token header.
 */
export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const cookieHeader = request.headers.get("cookie") ?? "";
    const existing = cookieHeader
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${CSRF_COOKIE_NAME}=`))
      ?.slice(CSRF_COOKIE_NAME.length + 1);
    const token = existing && existing.length > 0 ? existing : generateCsrfToken();
    const response = NextResponse.json({ csrfToken: token });
    if (!existing) {
      response.cookies.set(CSRF_COOKIE_NAME, token, {
        sameSite: "lax",
        path: "/",
        maxAge: 86400,
        secure: process.env.NODE_ENV === "production",
      });
    }
    return response;
  });
}

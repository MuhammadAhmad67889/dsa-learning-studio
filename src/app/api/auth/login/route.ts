import { NextResponse } from "next/server";
import { loginUser } from "@/lib/auth-service";
import {
  getRequestMeta,
  handleApi,
  readJsonBody,
  setSessionCookie,
} from "@/lib/http";
import { checkRateLimit, LOGIN_RATE_LIMIT } from "@/lib/rate-limit";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const limit = checkRateLimit(
      `login:${meta.ip}`,
      LOGIN_RATE_LIMIT.limit,
      LOGIN_RATE_LIMIT.windowMs
    );
    if (!limit.allowed) {
      const blocked = NextResponse.json(
        { error: "Too many sign-in attempts. Please try again in a few minutes." },
        { status: 429 }
      );
      blocked.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return blocked;
    }
    const body = await readJsonBody(request, ["email", "password"]);
    const result = await loginUser(
      authDb,
      { email: body.email as string, password: body.password as string },
      meta
    );
    if (result.mfaRequired) {
      return NextResponse.json({
        mfaRequired: true,
        challengeId: result.challengeId,
      });
    }
    const response = NextResponse.json({ user: result.user });
    setSessionCookie(response, result.sessionToken);
    return response;
  });
}

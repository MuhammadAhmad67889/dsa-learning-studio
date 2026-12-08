import { NextResponse } from "next/server";
import { requestPasswordReset } from "@/lib/auth-service";
import { getRequestMeta, handleApi, readJsonBody } from "@/lib/http";
import {
  checkRateLimit,
  PASSWORD_RESET_RATE_LIMIT,
} from "@/lib/rate-limit";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const limit = checkRateLimit(
      `password-reset:${meta.ip}`,
      PASSWORD_RESET_RATE_LIMIT.limit,
      PASSWORD_RESET_RATE_LIMIT.windowMs
    );
    if (!limit.allowed) {
      const blocked = NextResponse.json(
        { error: "Too many reset requests. Please try again later." },
        { status: 429 }
      );
      blocked.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return blocked;
    }
    const body = await readJsonBody(request, ["email"]);
    await requestPasswordReset(
      authDb,
      { email: body.email as string },
      meta
    );
    // Same answer whether the account exists or not.
    return NextResponse.json({
      message:
        "If an account exists for that email, a password reset was requested.",
    });
  });
}

import { NextResponse } from "next/server";
import { registerUser } from "@/lib/auth-service";
import {
  getRequestMeta,
  handleApi,
  readJsonBody,
  setSessionCookie,
} from "@/lib/http";
import { checkRateLimit, REGISTER_RATE_LIMIT } from "@/lib/rate-limit";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const limit = checkRateLimit(
      `register:${meta.ip}`,
      REGISTER_RATE_LIMIT.limit,
      REGISTER_RATE_LIMIT.windowMs
    );
    if (!limit.allowed) {
      const blocked = NextResponse.json(
        { error: "Too many accounts created from this address. Please try again later." },
        { status: 429 }
      );
      blocked.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return blocked;
    }
    const body = await readJsonBody(request, ["email", "password"]);
    const { user, sessionToken } = await registerUser(
      authDb,
      { email: body.email as string, password: body.password as string },
      meta
    );
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, sessionToken);
    return response;
  });
}

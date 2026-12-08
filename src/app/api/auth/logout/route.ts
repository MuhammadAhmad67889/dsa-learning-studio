import { NextResponse } from "next/server";
import { logoutUser } from "@/lib/auth-service";
import {
  clearSessionCookieOn,
  getRequestMeta,
  handleApi,
} from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    await logoutUser(authDb, request.headers.get("cookie"), meta);
    const response = NextResponse.json({ ok: true });
    clearSessionCookieOn(response);
    return response;
  });
}

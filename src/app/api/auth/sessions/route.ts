import { NextResponse } from "next/server";
import { listUserSessions, revokeUserSession } from "@/lib/auth-service";
import {
  clearSessionCookieOn,
  getRequestMeta,
  handleApi,
  readJsonBody,
} from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const sessions = await listUserSessions(
      authDb,
      request.headers.get("cookie")
    );
    return NextResponse.json({ sessions });
  });
}

export async function DELETE(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const body = await readJsonBody(request, ["sessionId"]);
    const { revokedCurrent } = await revokeUserSession(
      authDb,
      request.headers.get("cookie"),
      body.sessionId as string,
      meta
    );
    const response = NextResponse.json({ ok: true });
    if (revokedCurrent) {
      clearSessionCookieOn(response);
    }
    return response;
  });
}

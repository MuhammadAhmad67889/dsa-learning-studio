import { NextResponse } from "next/server";
import { disableMfa } from "@/lib/auth-service";
import {
  getRequestMeta,
  handleApi,
  readJsonBody,
  setSessionCookie,
} from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const body = await readJsonBody(request, ["password", "code"]);
    const { sessionToken } = await disableMfa(
      authDb,
      request.headers.get("cookie"),
      {
        password: body.password as string,
        code: body.code as string,
      },
      meta
    );
    const response = NextResponse.json({
      message: "Multi-factor authentication is now off.",
    });
    // Disabling MFA rotates the session, so the new token goes out here.
    setSessionCookie(response, sessionToken);
    return response;
  });
}

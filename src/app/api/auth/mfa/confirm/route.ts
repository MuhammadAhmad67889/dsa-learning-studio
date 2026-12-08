import { NextResponse } from "next/server";
import { confirmMfa } from "@/lib/auth-service";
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
    const body = await readJsonBody(request, ["code"]);
    const { recoveryCodes, sessionToken } = await confirmMfa(
      authDb,
      request.headers.get("cookie"),
      { code: body.code as string },
      meta
    );
    const response = NextResponse.json({ recoveryCodes });
    // Confirming MFA rotates the session, so the new token goes out here.
    setSessionCookie(response, sessionToken);
    return response;
  });
}

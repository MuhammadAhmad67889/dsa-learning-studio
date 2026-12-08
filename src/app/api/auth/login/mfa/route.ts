import { NextResponse } from "next/server";
import { completeMfaLogin } from "@/lib/auth-service";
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
    const body = await readJsonBody(request, ["challengeId", "code"]);
    const { user, sessionToken } = await completeMfaLogin(
      authDb,
      {
        challengeId: body.challengeId as string,
        code: body.code as string,
      },
      meta
    );
    const response = NextResponse.json({ user });
    setSessionCookie(response, sessionToken);
    return response;
  });
}

import { NextResponse } from "next/server";
import { regenerateRecoveryCodes } from "@/lib/auth-service";
import { getRequestMeta, handleApi, readJsonBody } from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const body = await readJsonBody(request, ["code"]);
    const { recoveryCodes } = await regenerateRecoveryCodes(
      authDb,
      request.headers.get("cookie"),
      { code: body.code as string },
      meta
    );
    // New codes replace the old ones. Save them now: they are shown once.
    return NextResponse.json({ recoveryCodes });
  });
}

import { NextResponse } from "next/server";
import { verifyEmail } from "@/lib/auth-service";
import { getRequestMeta, handleApi, readJsonBody } from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const body = await readJsonBody(request, ["code"]);
    await verifyEmail(
      authDb,
      request.headers.get("cookie"),
      { code: body.code as string },
      meta
    );
    return NextResponse.json({
      message: "Your email address is now verified.",
    });
  });
}

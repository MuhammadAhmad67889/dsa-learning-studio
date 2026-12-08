import { NextResponse } from "next/server";
import { resetPassword } from "@/lib/auth-service";
import { getRequestMeta, handleApi, readJsonBody } from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const body = await readJsonBody(request, ["token", "newPassword"]);
    await resetPassword(
      authDb,
      {
        token: body.token as string,
        newPassword: body.newPassword as string,
      },
      meta
    );
    return NextResponse.json({
      message: "Your password has been changed. Please sign in again.",
    });
  });
}

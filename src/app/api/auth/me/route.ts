import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-service";
import { handleApi } from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const user = await getCurrentUser(authDb, request.headers.get("cookie"));
    return NextResponse.json({ user });
  });
}

import { NextResponse } from "next/server";
import { setupMfa } from "@/lib/auth-service";
import { getRequestMeta, handleApi } from "@/lib/http";
import { authDb } from "@/lib/session-store";

export async function POST(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const { secret, otpauthUrl } = await setupMfa(
      authDb,
      request.headers.get("cookie"),
      meta
    );
    // The secret is returned exactly once, here. Save it now: it will
    // never be shown again.
    return NextResponse.json({ secret, otpauthUrl });
  });
}

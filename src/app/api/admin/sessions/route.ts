import { NextResponse } from "next/server";
import { listAdminSessions } from "@/lib/admin-service";
import { getAuthorizedAdmin } from "@/lib/authorize";
import { getRequestMeta, handleApi } from "@/lib/http";
import { ADMIN_API_RATE_LIMIT, checkRateLimit } from "@/lib/rate-limit";
import { adminDb } from "@/lib/session-store";

/** Active sessions across all users, with each user's email. ADMIN only. */
export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const limit = checkRateLimit(
      `admin:${meta.ip}`,
      ADMIN_API_RATE_LIMIT.limit,
      ADMIN_API_RATE_LIMIT.windowMs
    );
    if (!limit.allowed) {
      const blocked = NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
      blocked.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return blocked;
    }
    await getAuthorizedAdmin(request);
    const sessions = await listAdminSessions(adminDb);
    return NextResponse.json({ sessions });
  });
}

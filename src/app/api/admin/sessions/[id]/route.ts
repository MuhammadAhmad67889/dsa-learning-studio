import { NextResponse } from "next/server";
import { revokeAdminSession } from "@/lib/admin-service";
import { getAuthorizedAdmin } from "@/lib/authorize";
import { getRequestMeta, handleApi } from "@/lib/http";
import { ADMIN_API_RATE_LIMIT, checkRateLimit } from "@/lib/rate-limit";
import { adminDb } from "@/lib/session-store";

/** Revokes any user's session. ADMIN only; the revocation is audited. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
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
    const { user: admin } = await getAuthorizedAdmin(request);
    const { id } = await params;
    await revokeAdminSession(adminDb, admin, id, meta);
    return NextResponse.json({ ok: true });
  });
}

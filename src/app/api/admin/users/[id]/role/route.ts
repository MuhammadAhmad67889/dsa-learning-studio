import { NextResponse } from "next/server";
import { changeUserRole } from "@/lib/admin-service";
import { getAuthorizedAdmin } from "@/lib/authorize";
import {
  getRequestMeta,
  handleApi,
  readJsonBody,
} from "@/lib/http";
import { ADMIN_API_RATE_LIMIT, checkRateLimit } from "@/lib/rate-limit";
import { adminDb } from "@/lib/session-store";

/**
 * Changes one user's role. ADMIN only. The service refuses self-demotion
 * and demoting the last admin, and writes a role_change audit event.
 */
export async function PATCH(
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
    const body = await readJsonBody(request, ["role"]);
    const user = await changeUserRole(
      adminDb,
      admin,
      id,
      body.role,
      meta
    );
    return NextResponse.json({ user });
  });
}

import { NextResponse } from "next/server";
import { listAdminUsers } from "@/lib/admin-service";
import { getAuthorizedAdmin } from "@/lib/authorize";
import { getRequestMeta, handleApi, parsePagination } from "@/lib/http";
import { ADMIN_API_RATE_LIMIT, checkRateLimit } from "@/lib/rate-limit";
import { adminDb } from "@/lib/session-store";

/**
 * Paginated user list, filterable by role and searchable by email.
 * Users are returned in the safe shape only — never passwordHash or
 * mfaSecret. ADMIN only.
 */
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
    const params = new URL(request.url).searchParams;
    const { page, pageSize } = parsePagination(params);
    const result = await listAdminUsers(adminDb, {
      role: params.get("role") ?? undefined,
      search: params.get("search") ?? undefined,
      page,
      pageSize,
    });
    return NextResponse.json(result);
  });
}

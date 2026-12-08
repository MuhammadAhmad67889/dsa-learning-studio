import { NextResponse } from "next/server";
import { getSecurityEvents } from "@/lib/admin-service";
import { getAuthorizedAdmin } from "@/lib/authorize";
import {
  getRequestMeta,
  handleApi,
  parseAuditFilters,
  parsePagination,
} from "@/lib/http";
import { ADMIN_API_RATE_LIMIT, checkRateLimit } from "@/lib/rate-limit";
import { adminDb } from "@/lib/session-store";

/**
 * Failed logins, blocked requests and other suspicious auth events,
 * filterable the same way as the audit list. ADMIN only.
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
    const result = await getSecurityEvents(adminDb, {
      ...parseAuditFilters(params),
      page,
      pageSize,
    });
    return NextResponse.json(result);
  });
}

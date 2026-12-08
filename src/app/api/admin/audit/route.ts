import { NextResponse } from "next/server";
import { queryAudit } from "@/lib/audit";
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
 * Paginated audit events, filterable by date, type, severity, user and
 * outcome. ADMIN only. Audit rows are append-only — there is no route
 * that updates or deletes them.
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
    const result = await queryAudit(adminDb, {
      ...parseAuditFilters(params),
      page,
      pageSize,
    });
    return NextResponse.json(result);
  });
}

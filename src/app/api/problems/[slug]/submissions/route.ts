import { NextResponse } from "next/server";
import { handleApi, parsePagination } from "@/lib/http";
import { listSubmissionsApi } from "@/lib/problem-api";
import { problemApiDb } from "@/lib/session-store";

/**
 * GET /api/problems/[slug]/submissions — the caller's own submissions
 * for this problem, newest first, paginated. Signed-in only. An
 * instructor or admin may pass ?userId= to read another user's
 * submissions for the problem; a student asking for someone else's
 * gets a 403.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const { slug } = await params;
    const url = new URL(request.url);
    const { page, pageSize } = parsePagination(url.searchParams);
    const userId = url.searchParams.get("userId") ?? undefined;
    const result = await listSubmissionsApi(
      problemApiDb,
      request.headers.get("cookie"),
      slug,
      { page, pageSize, userId }
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

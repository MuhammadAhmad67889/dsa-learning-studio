import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { getProblemApi } from "@/lib/problem-api";
import { problemApiDb } from "@/lib/session-store";

/** GET /api/problems/[slug] — problem detail: statement, starter code
 * and visible test cases only. Public to read, like a lesson; hidden
 * test cases never appear in the response. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const { slug } = await params;
    const result = await getProblemApi(
      problemApiDb,
      request.headers.get("cookie"),
      slug
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

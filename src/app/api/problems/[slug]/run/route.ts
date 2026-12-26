import { NextResponse } from "next/server";
import { handleApi, readJsonBody } from "@/lib/http";
import { runProblemApi } from "@/lib/problem-api";
import { problemApiDb } from "@/lib/session-store";

/**
 * POST /api/problems/[slug]/run — trial run against the visible test
 * cases only. Admin only, because the server runner is not isolated
 * yet; regular accounts run samples in the browser. No submission row is
 * created, so trying out an idea costs nothing on the record. CSRF and
 * the generic API rate limit run in the proxy.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const body = await readJsonBody(request, ["code", "language"]);
    const { slug } = await params;
    const result = await runProblemApi(
      problemApiDb,
      request.headers.get("cookie"),
      slug,
      { code: body.code, language: body.language }
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

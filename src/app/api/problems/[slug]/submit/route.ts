import { NextResponse } from "next/server";
import { handleApi, readJsonBody } from "@/lib/http";
import { submitProblemApi } from "@/lib/problem-api";
import { problemApiDb } from "@/lib/session-store";

/**
 * POST /api/problems/[slug]/submit — runs the code against every test
 * case (visible and hidden) and records a submission. Admin only,
 * because the server runner is not isolated yet. The response masks
 * hidden cases to pass/fail only:
 * their inputs and expected outputs never reach the client.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const body = await readJsonBody(request, ["code", "language"]);
    const { slug } = await params;
    const result = await submitProblemApi(
      problemApiDb,
      request.headers.get("cookie"),
      slug,
      { code: body.code, language: body.language }
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

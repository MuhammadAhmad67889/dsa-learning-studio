import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { getQuizApi } from "@/lib/quiz-api";
import { quizApiDb } from "@/lib/session-store";

/**
 * GET /api/lessons/[module]/[lesson]/quiz — the lesson's quiz
 * questions and options, without answers or explanations. Signed-in
 * only (STUDENT and up). CSRF and the generic API rate limit run in
 * the proxy.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ module: string; lesson: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const { module, lesson } = await params;
    const result = await getQuizApi(
      quizApiDb,
      request.headers.get("cookie"),
      module,
      lesson
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

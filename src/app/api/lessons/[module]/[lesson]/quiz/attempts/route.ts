import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { listQuizAttemptsApi } from "@/lib/quiz-api";
import { quizApiDb } from "@/lib/session-store";

/**
 * GET /api/lessons/[module]/[lesson]/quiz/attempts — the caller's own
 * attempts for this quiz, newest first, with their best score.
 * Signed-in only (STUDENT and up).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ module: string; lesson: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const { module, lesson } = await params;
    const result = await listQuizAttemptsApi(
      quizApiDb,
      request.headers.get("cookie"),
      module,
      lesson
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

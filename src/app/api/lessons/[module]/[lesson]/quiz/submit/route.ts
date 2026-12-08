import { NextResponse } from "next/server";
import { handleApi, readJsonBody } from "@/lib/http";
import { submitQuizApi } from "@/lib/quiz-api";
import { quizApiDb } from "@/lib/session-store";

/**
 * POST /api/lessons/[module]/[lesson]/quiz/submit — scores the
 * submitted answers on the server and records the attempt. Signed-in
 * only (STUDENT and up). A `score` field in the body is accepted but
 * deliberately ignored: the server computes the score from the stored
 * answers, so a manipulated score changes nothing.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ module: string; lesson: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const body = await readJsonBody(request, ["answers", "score"]);
    const { module, lesson } = await params;
    const result = await submitQuizApi(
      quizApiDb,
      request.headers.get("cookie"),
      module,
      lesson,
      { answers: body.answers, score: body.score }
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

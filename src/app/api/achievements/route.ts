import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { getAchievementsApi } from "@/lib/quiz-api";
import { quizApiDb } from "@/lib/session-store";

/**
 * GET /api/achievements — the caller's own achievements, recomputed
 * from their real progress, quiz attempts and submissions. Signed-in
 * only (STUDENT and up). There is deliberately no route for reading
 * another user's achievements.
 */
export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const result = await getAchievementsApi(
      quizApiDb,
      request.headers.get("cookie")
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

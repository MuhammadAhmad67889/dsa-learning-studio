import { NextResponse } from "next/server";
import { getRequestMeta, handleApi } from "@/lib/http";
import { uncompleteLessonApi } from "@/lib/lesson-api";
import { checkRateLimit, LESSON_WRITE_RATE_LIMIT } from "@/lib/rate-limit";
import { lessonApiDb } from "@/lib/session-store";

/** POST /api/lessons/[module]/[lesson]/uncomplete — removes the
 * caller's completion for the lesson. Signed-in only; see the
 * complete route for the CSRF and rate-limit notes. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ module: string; lesson: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const limit = checkRateLimit(
      `lesson-uncomplete:${meta.ip}`,
      LESSON_WRITE_RATE_LIMIT.limit,
      LESSON_WRITE_RATE_LIMIT.windowMs
    );
    if (!limit.allowed) {
      const blocked = NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
      blocked.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return blocked;
    }
    const { module, lesson } = await params;
    const result = await uncompleteLessonApi(
      lessonApiDb,
      request.headers.get("cookie"),
      module,
      lesson
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

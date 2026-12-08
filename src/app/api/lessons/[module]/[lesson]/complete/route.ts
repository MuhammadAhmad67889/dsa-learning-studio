import { NextResponse } from "next/server";
import { getRequestMeta, handleApi } from "@/lib/http";
import { completeLessonApi } from "@/lib/lesson-api";
import { checkRateLimit, LESSON_WRITE_RATE_LIMIT } from "@/lib/rate-limit";
import { lessonApiDb } from "@/lib/session-store";

/**
 * POST /api/lessons/[module]/[lesson]/complete — marks the lesson
 * complete for the signed-in caller. CSRF and the generic API rate
 * limit run in the proxy; this handler adds a per-endpoint write limit.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ module: string; lesson: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const meta = getRequestMeta(request);
    const limit = checkRateLimit(
      `lesson-complete:${meta.ip}`,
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
    const result = await completeLessonApi(
      lessonApiDb,
      request.headers.get("cookie"),
      module,
      lesson
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

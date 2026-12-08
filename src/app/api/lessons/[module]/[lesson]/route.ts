import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { getLessonDetailApi } from "@/lib/lesson-api";
import { lessonApiDb } from "@/lib/session-store";

/**
 * GET /api/lessons/[module]/[lesson] — one lesson: explanation steps,
 * visualization config, the practice problem (visible test cases only),
 * and the quiz question count. Public to read; the response never
 * contains hidden test cases or quiz answers.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ module: string; lesson: string }> }
): Promise<NextResponse> {
  return handleApi(async () => {
    const { module, lesson } = await params;
    const result = await getLessonDetailApi(
      lessonApiDb,
      request.headers.get("cookie"),
      module,
      lesson
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

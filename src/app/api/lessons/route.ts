import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { listLessonsApi } from "@/lib/lesson-api";
import { lessonApiDb } from "@/lib/session-store";

/** GET /api/lessons — all modules and lessons. Public; signed-in
 * callers also get completion and bookmark flags per lesson. */
export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const result = await listLessonsApi(
      lessonApiDb,
      request.headers.get("cookie")
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

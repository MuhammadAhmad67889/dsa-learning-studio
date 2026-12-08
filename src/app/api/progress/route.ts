import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { getProgressApi } from "@/lib/lesson-api";
import { lessonApiDb } from "@/lib/session-store";

/** GET /api/progress — the signed-in caller's progress: per-module
 * counts, overall percentage, streak, and recent completions. The
 * streak is computed server-side from completion dates. Guests get
 * a 401. */
export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const result = await getProgressApi(
      lessonApiDb,
      request.headers.get("cookie")
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

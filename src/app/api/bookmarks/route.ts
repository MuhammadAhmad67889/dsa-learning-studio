import { NextResponse } from "next/server";
import { handleApi } from "@/lib/http";
import { listBookmarksApi } from "@/lib/lesson-api";
import { lessonApiDb } from "@/lib/session-store";

/** GET /api/bookmarks — the signed-in caller's bookmarks, newest
 * first, with lesson and module info. Guests get a 401. */
export async function GET(request: Request): Promise<NextResponse> {
  return handleApi(async () => {
    const result = await listBookmarksApi(
      lessonApiDb,
      request.headers.get("cookie")
    );
    return NextResponse.json(result.body, { status: result.status });
  });
}

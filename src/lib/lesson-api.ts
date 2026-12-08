import { isBookmarked, listBookmarks, toggleBookmark } from "./bookmarks";
import type { LessonsDb } from "./db";
import {
  getLessonBySlug,
  getNextLesson,
  getPrevLesson,
  listLessonsWithProgress,
  toLessonDetail,
  NotFoundError,
} from "./lessons";
import {
  getUserProgress,
  isLessonComplete,
  markLessonComplete,
  unmarkLessonComplete,
} from "./progress";
import { requireRole } from "./rbac";
import { getSessionFromCookie, requireAuth } from "./session";
import type { SessionDb } from "./db";

/**
 * The logic behind the lesson API routes, kept separate from the route
 * handlers so tests can run it against a fake database. Route handlers
 * are thin wrappers: they call one function here and turn the result
 * into a response. Every function returns { status, body }.
 *
 * CSRF and the generic API rate limit run in the proxy before any of
 * these are reached. Auth and ownership are checked here, per call.
 */

export type LessonApiDb = LessonsDb & SessionDb;

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

async function signedInUser(
  db: LessonApiDb,
  cookieHeader: string | null
): Promise<{ id: string; role: string } | null> {
  const found = await getSessionFromCookie(db, cookieHeader);
  return found ? found.user : null;
}

/** GET /api/lessons — modules and lessons, with completion flags when
 * the caller is signed in. Public: guests get the same list, unflagged. */
export async function listLessonsApi(
  db: LessonApiDb,
  cookieHeader: string | null
): Promise<ApiResult> {
  const user = await signedInUser(db, cookieHeader);
  const modules = await listLessonsWithProgress(db, user ? user.id : null);
  return { status: 200, body: { modules } };
}

/** GET /api/lessons/[module]/[lesson] — lesson detail. Public to read;
 * the response never contains hidden test cases or quiz answers. */
export async function getLessonDetailApi(
  db: LessonApiDb,
  cookieHeader: string | null,
  moduleSlug: string,
  lessonSlug: string
): Promise<ApiResult> {
  const user = await signedInUser(db, cookieHeader);
  const row = await getLessonBySlug(db, moduleSlug, lessonSlug);
  const completed = user
    ? await isLessonComplete(db, user.id, row.id)
    : false;
  const bookmarked = user ? await isBookmarked(db, user.id, row.id) : false;
  const [prevLesson, nextLesson] = await Promise.all([
    getPrevLesson(db, moduleSlug, lessonSlug),
    getNextLesson(db, moduleSlug, lessonSlug),
  ]);
  const detail = toLessonDetail(row, {
    completed,
    bookmarked,
    prevLesson,
    nextLesson,
  });
  return { status: 200, body: { lesson: detail } };
}

async function signedInStudent(
  db: LessonApiDb,
  cookieHeader: string | null
): Promise<{ id: string; role: string }> {
  const found = await requireAuth(db, cookieHeader);
  requireRole(found.user, "STUDENT", "INSTRUCTOR", "ADMIN");
  return found.user;
}

async function resolveLessonId(
  db: LessonApiDb,
  moduleSlug: string,
  lessonSlug: string
): Promise<string> {
  const row = await getLessonBySlug(db, moduleSlug, lessonSlug);
  return row.id;
}

/** POST /api/lessons/[module]/[lesson]/complete — signed-in only. */
export async function completeLessonApi(
  db: LessonApiDb,
  cookieHeader: string | null,
  moduleSlug: string,
  lessonSlug: string
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const lessonId = await resolveLessonId(db, moduleSlug, lessonSlug);
  const result = await markLessonComplete(db, user, user.id, lessonId);
  return {
    status: 200,
    body: {
      completed: true,
      alreadyCompleted: result.alreadyCompleted,
      completedAt: result.completedAt.toISOString(),
    },
  };
}

/** POST /api/lessons/[module]/[lesson]/uncomplete — signed-in only. */
export async function uncompleteLessonApi(
  db: LessonApiDb,
  cookieHeader: string | null,
  moduleSlug: string,
  lessonSlug: string
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const lessonId = await resolveLessonId(db, moduleSlug, lessonSlug);
  const result = await unmarkLessonComplete(db, user, user.id, lessonId);
  return {
    status: 200,
    body: { completed: false, wasCompleted: result.wasCompleted },
  };
}

/** POST /api/lessons/[module]/[lesson]/bookmark — toggles, signed-in only. */
export async function toggleBookmarkApi(
  db: LessonApiDb,
  cookieHeader: string | null,
  moduleSlug: string,
  lessonSlug: string
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const lessonId = await resolveLessonId(db, moduleSlug, lessonSlug);
  const result = await toggleBookmark(db, user, user.id, lessonId);
  return { status: 200, body: { bookmarked: result.bookmarked } };
}

/** GET /api/bookmarks — the caller's own bookmarks. Signed-in only. */
export async function listBookmarksApi(
  db: LessonApiDb,
  cookieHeader: string | null
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const bookmarks = await listBookmarks(db, user, user.id);
  return { status: 200, body: { bookmarks } };
}

/** GET /api/progress — the caller's own progress and streak. */
export async function getProgressApi(
  db: LessonApiDb,
  cookieHeader: string | null
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const progress = await getUserProgress(db, user, user.id);
  return { status: 200, body: { progress } };
}

export { NotFoundError };

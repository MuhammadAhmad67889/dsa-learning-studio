import { describe, expect, it } from "vitest";
import {
  completeLessonApi,
  getLessonDetailApi,
  getProgressApi,
  listBookmarksApi,
  listLessonsApi,
  toggleBookmarkApi,
} from "../src/lib/lesson-api";
import { createSession } from "../src/lib/session";
import { AuthError } from "../src/lib/session";
import {
  cookieHeaderFor,
  FakeDb,
  seedFakeCurriculum,
  TEST_META,
} from "./fake-db";

const MODULE = "arrays-and-strings";
const LESSON = "arrays-the-basics";

async function signedInDb(): Promise<{ db: FakeDb; cookie: string; userId: string }> {
  const db = new FakeDb();
  seedFakeCurriculum(db);
  const user = await db.user.create({
    data: {
      email: "student@example.com",
      passwordHash: "hash",
      role: "STUDENT",
      emailVerified: true,
    },
  });
  const { token } = await createSession(
    db.asLessonApiDb(),
    user.id,
    TEST_META
  );
  return { db, cookie: cookieHeaderFor(token), userId: user.id };
}

describe("lesson API (fake DB)", () => {
  it("lets a guest list lessons, with no completion flags", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    const result = await listLessonsApi(db.asLessonApiDb(), null);
    expect(result.status).toBe(200);
    const modules = result.body.modules as { lessons: unknown[] }[];
    expect(modules).toHaveLength(8);
    expect(modules[0].lessons).toHaveLength(3);
  });

  it("lets a guest read a lesson without hidden test data or quiz answers", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    const result = await getLessonDetailApi(
      db.asLessonApiDb(),
      null,
      MODULE,
      LESSON
    );
    expect(result.status).toBe(200);
    const lesson = result.body.lesson as Record<string, unknown>;
    expect(lesson.title).toBe("Arrays: The Basics");
    expect(Array.isArray(lesson.steps)).toBe(true);
    expect((lesson.steps as unknown[]).length).toBe(5);
    const problem = lesson.problem as Record<string, unknown>;
    expect(problem.title).toBe("Reverse an Array");
    const visible = problem.visibleTestCases as { input: string; expectedOutput: string }[];
    expect(visible).toHaveLength(3);
    expect(visible.every((t) => t.input.length > 0)).toBe(true);
    // The response must never carry hidden test data or quiz answers.
    const serialized = JSON.stringify(result.body);
    expect(serialized).not.toContain("[42, 0, -3, 10]");
    expect(serialized).not.toContain("[3, 2, 2, 1, 1]");
    expect(serialized).not.toContain("correctIndex");
    expect(serialized).not.toContain("zero-indexed");
    expect(lesson.quizQuestionCount).toBe(5);
    expect(lesson.completed).toBe(false);
    expect(lesson.bookmarked).toBe(false);
  });

  it("returns 404 for an unknown lesson", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    await expect(
      getLessonDetailApi(db.asLessonApiDb(), null, MODULE, "no-such-lesson")
    ).rejects.toMatchObject({ status: 404 });
  });

  it("refuses a guest completing a lesson (401)", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    await expect(
      completeLessonApi(db.asLessonApiDb(), null, MODULE, LESSON)
    ).rejects.toBeInstanceOf(AuthError);
    await expect(
      completeLessonApi(db.asLessonApiDb(), null, MODULE, LESSON)
    ).rejects.toMatchObject({ status: 401 });
  });

  it("refuses a guest reading bookmarks or progress (401)", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    await expect(listBookmarksApi(db.asLessonApiDb(), null)).rejects.toMatchObject({
      status: 401,
    });
    await expect(getProgressApi(db.asLessonApiDb(), null)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("lets a student complete their own lesson, idempotently", async () => {
    const { db, cookie } = await signedInDb();
    const apiDb = db.asLessonApiDb();
    const first = await completeLessonApi(apiDb, cookie, MODULE, LESSON);
    expect(first.status).toBe(200);
    expect(first.body.completed).toBe(true);
    expect(first.body.alreadyCompleted).toBe(false);
    const second = await completeLessonApi(apiDb, cookie, MODULE, LESSON);
    expect(second.body.alreadyCompleted).toBe(true);
    expect(db.progressRows).toHaveLength(1);

    const detail = await getLessonDetailApi(apiDb, cookie, MODULE, LESSON);
    const lesson = detail.body.lesson as Record<string, unknown>;
    expect(lesson.completed).toBe(true);
    const progress = await getProgressApi(apiDb, cookie);
    const progressBody = progress.body.progress as Record<string, unknown>;
    expect(progressBody.completedCount).toBe(1);
    expect(progressBody.totalLessons).toBe(24);
  });

  it("toggles a bookmark for a signed-in student", async () => {
    const { db, cookie } = await signedInDb();
    const apiDb = db.asLessonApiDb();
    const added = await toggleBookmarkApi(apiDb, cookie, MODULE, LESSON);
    expect(added.body.bookmarked).toBe(true);
    const listed = await listBookmarksApi(apiDb, cookie);
    const bookmarks = listed.body.bookmarks as { lessonSlug: string }[];
    expect(bookmarks).toHaveLength(1);
    expect(bookmarks[0].lessonSlug).toBe(LESSON);
    const removed = await toggleBookmarkApi(apiDb, cookie, MODULE, LESSON);
    expect(removed.body.bookmarked).toBe(false);
    expect(db.bookmarks).toHaveLength(0);
  });

  it("refuses to complete an unknown lesson (404)", async () => {
    const { db, cookie } = await signedInDb();
    await expect(
      completeLessonApi(db.asLessonApiDb(), cookie, MODULE, "no-such-lesson")
    ).rejects.toMatchObject({ status: 404 });
  });
});

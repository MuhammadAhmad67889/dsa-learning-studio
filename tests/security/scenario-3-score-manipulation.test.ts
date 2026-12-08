// Scenario 3 — users cannot manipulate quiz scores or protected progress.
// Covers the third required verification scenario: a forged score in
// the quiz body is ignored, progress comes from server rows only, and
// there is no API at all that writes achievements or raw progress rows.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getUserAchievements } from "../../src/lib/achievements";
import { getUserProgress, markLessonComplete } from "../../src/lib/progress";
import { getQuizApi, submitQuizApi } from "../../src/lib/quiz-api";
import { TokenBucketRateLimiter } from "../../src/lib/rate-limit";
import {
  LESSON_ID,
  LESSON_SLUG,
  MODULE_SLUG,
  twoStudents,
  wrongAnswers,
} from "./helpers";

describe("Scenario 3 — users cannot manipulate quiz scores or protected progress", () => {
  it("a forged score in the quiz body is ignored: the stored attempt uses the computed score", async () => {
    const { db, idA, cookieA } = await twoStudents();
    const result = await submitQuizApi(
      db.asQuizApiDb(),
      cookieA,
      MODULE_SLUG,
      LESSON_SLUG,
      // Every answer is wrong, so the real score is 0 — but the body claims 5.
      { answers: await wrongAnswers(db), score: 5 },
      { limiter: new TokenBucketRateLimiter() }
    );
    expect(result.status).toBe(200);
    expect(result.body.score).toBe(0);
    expect(result.body.total).toBe(5);
    const stored = db.quizAttempts.find((row) => row.userId === idA);
    expect(stored).toBeDefined();
    expect(stored?.score).toBe(0);
    expect(stored?.totalQuestions).toBe(5);
  });

  it("the quiz fetch never leaks the answers, so there is nothing to forge from", async () => {
    const { db, cookieA } = await twoStudents();
    const result = await getQuizApi(db.asQuizApiDb(), cookieA, MODULE_SLUG, LESSON_SLUG);
    expect(JSON.stringify(result.body)).not.toContain("correctIndex");
  });

  it("marking another user's lesson complete is refused, and no row is written", async () => {
    const { db, idA, idB } = await twoStudents();
    await expect(
      markLessonComplete(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idB, LESSON_ID)
    ).rejects.toMatchObject({ status: 403 });
    expect(db.progressRows).toHaveLength(0);
  });

  it("completing a lesson writes one server-made row: the caller supplies no date or count", async () => {
    const { db, idA } = await twoStudents();
    const before = Date.now();
    const result = await markLessonComplete(
      db.asLessonsDb(),
      { id: idA, role: "STUDENT" },
      idA,
      LESSON_ID
    );
    expect(result.alreadyCompleted).toBe(false);
    expect(result.completedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(result.completedAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(db.progressRows).toHaveLength(1);
    expect(db.progressRows[0].userId).toBe(idA);
    // A second call does not create a second row.
    await markLessonComplete(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idA, LESSON_ID);
    expect(db.progressRows).toHaveLength(1);
    const progress = await getUserProgress(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idA);
    expect(progress.completedCount).toBe(1);
  });

  it("there is no API that writes an achievement directly", () => {
    // The achievements route only defines GET. A POST to it has no
    // handler, so the platform cannot award a badge from a request.
    const source = readFileSync(
      join(process.cwd(), "src/app/api/achievements/route.ts"),
      "utf8"
    );
    expect(source).toContain("export async function GET");
    expect(source).not.toContain("export async function POST");
    expect(source).not.toContain("export async function PATCH");
    expect(source).not.toContain("export async function PUT");
  });

  it("achievements are recomputed from real rows, so a forged claim earns nothing", async () => {
    const { db, idA } = await twoStudents();
    const before = await getUserAchievements(db.asAchievementsDb(), idA);
    expect(before.earnedCount).toBe(0);
    // Completing a lesson for real is the only way to earn First Steps.
    await markLessonComplete(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idA, LESSON_ID);
    const after = await getUserAchievements(db.asAchievementsDb(), idA);
    expect(after.earnedCount).toBe(1);
    expect(after.achievements.find((item) => item.id === "first-steps")?.earned).toBe(true);
  });

  it("there is no API that writes a raw progress row", () => {
    // The progress route only defines GET. Progress rows are created
    // only by markLessonComplete, after the ownership check.
    const source = readFileSync(
      join(process.cwd(), "src/app/api/progress/route.ts"),
      "utf8"
    );
    expect(source).toContain("export async function GET");
    expect(source).not.toContain("export async function POST");
    expect(source).not.toContain("export async function PATCH");
    expect(source).not.toContain("export async function PUT");
  });
});

// Scenario 1 — students cannot access other students' private data.
// Covers the first required verification scenario: every per-user
// resource (progress, bookmarks, submissions, quiz attempts,
// achievements, sessions, profile) is own-only at the service/API
// layer, with an admin as the only exception where the RBAC matrix
// allows it.

import { describe, expect, it } from "vitest";
import { getUserAchievements } from "../../src/lib/achievements";
import { getCurrentUser, listUserSessions } from "../../src/lib/auth-service";
import { listBookmarks, toggleBookmark } from "../../src/lib/bookmarks";
import { getUserProgress, markLessonComplete } from "../../src/lib/progress";
import { listSubmissionsApi } from "../../src/lib/problem-api";
import { getAchievementsApi, listQuizAttemptsApi } from "../../src/lib/quiz-api";
import { getQuizForLesson, submitQuiz } from "../../src/lib/quizzes";
import { TokenBucketRateLimiter } from "../../src/lib/rate-limit";
import {
  LESSON_ID,
  PROBLEM_SLUG,
  twoStudents,
  wrongAnswers,
} from "./helpers";

describe("Scenario 1 — students cannot access other students' private data", () => {
  it("student A cannot read student B's progress", async () => {
    const { db, idA, idB } = await twoStudents();
    await markLessonComplete(db.asLessonsDb(), { id: idB, role: "STUDENT" }, idB, LESSON_ID);
    await expect(
      getUserProgress(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idB)
    ).rejects.toMatchObject({ status: 403 });
    const own = await getUserProgress(db.asLessonsDb(), { id: idB, role: "STUDENT" }, idB);
    expect(own.completedCount).toBe(1);
  });

  it("student A cannot mark student B's lesson complete", async () => {
    const { db, idA, idB } = await twoStudents();
    await expect(
      markLessonComplete(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idB, LESSON_ID)
    ).rejects.toMatchObject({ status: 403 });
    expect(db.progressRows).toHaveLength(0);
  });

  it("student A cannot read or change student B's bookmarks", async () => {
    const { db, idA, idB } = await twoStudents();
    await toggleBookmark(db.asLessonsDb(), { id: idB, role: "STUDENT" }, idB, LESSON_ID);
    await expect(
      listBookmarks(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idB)
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      toggleBookmark(db.asLessonsDb(), { id: idA, role: "STUDENT" }, idB, LESSON_ID)
    ).rejects.toMatchObject({ status: 403 });
    const own = await listBookmarks(db.asLessonsDb(), { id: idB, role: "STUDENT" }, idB);
    expect(own).toHaveLength(1);
  });

  it("student A cannot list student B's submissions, even with ?userId=", async () => {
    const { db, idB, cookieA, cookieB } = await twoStudents();
    const problem = db.problems.find((row) => row.slug === PROBLEM_SLUG)!;
    await db.submission.create({
      data: {
        userId: idB,
        problemId: problem.id,
        code: "function f() {}",
        language: "javascript",
        status: "ACCEPTED",
        output: null,
        error: null,
        runtimeMs: 5,
      },
    });
    await expect(
      listSubmissionsApi(db.asProblemApiDb(), cookieA, PROBLEM_SLUG, { userId: idB })
    ).rejects.toMatchObject({ status: 403 });
    const ownB = await listSubmissionsApi(db.asProblemApiDb(), cookieB, PROBLEM_SLUG, {});
    expect(ownB.body.total).toBe(1);
    const ownA = await listSubmissionsApi(db.asProblemApiDb(), cookieA, PROBLEM_SLUG, {});
    expect(ownA.body.total).toBe(0);
  });

  it("student A sees only their own quiz attempts, never B's", async () => {
    const { db, idA, idB, cookieA, cookieB } = await twoStudents();
    const quiz = await getQuizForLesson(db.asQuizzesDb(), LESSON_ID);
    await submitQuiz(db.asQuizzesDb(), idB, quiz.id, await wrongAnswers(db), {
      limiter: new TokenBucketRateLimiter(),
    });
    const attemptsA = await listQuizAttemptsApi(db.asQuizApiDb(), cookieA, "arrays-and-strings", "arrays-the-basics");
    expect((attemptsA.body.attempts as unknown[])).toHaveLength(0);
    const attemptsB = await listQuizAttemptsApi(db.asQuizApiDb(), cookieB, "arrays-and-strings", "arrays-the-basics");
    expect((attemptsB.body.attempts as unknown[])).toHaveLength(1);
    // The attempt rows themselves are keyed by user id in the store.
    expect(db.quizAttempts.filter((row) => row.userId === idA)).toHaveLength(0);
    expect(db.quizAttempts.filter((row) => row.userId === idB)).toHaveLength(1);
  });

  it("student A cannot read student B's achievements", async () => {
    const { db, idA, idB, cookieA, cookieB } = await twoStudents();
    await markLessonComplete(db.asLessonsDb(), { id: idB, role: "STUDENT" }, idB, LESSON_ID);
    const achievementsA = await getAchievementsApi(db.asQuizApiDb(), cookieA);
    expect(achievementsA.body.earnedCount).toBe(0);
    const achievementsB = await getAchievementsApi(db.asQuizApiDb(), cookieB);
    expect(achievementsB.body.earnedCount).toBe(1);
    // Direct reads are also keyed by user id: B's rows never feed A's result.
    const directA = await getUserAchievements(db.asAchievementsDb(), idA);
    expect(directA.earnedCount).toBe(0);
  });

  it("student A lists only their own sessions", async () => {
    const { db, cookieA, cookieB } = await twoStudents();
    const sessionsA = await listUserSessions(db.asAuthDb(), cookieA);
    const sessionsB = await listUserSessions(db.asAuthDb(), cookieB);
    expect(sessionsA).toHaveLength(1);
    expect(sessionsB).toHaveLength(1);
    expect(sessionsA[0].id).not.toBe(sessionsB[0].id);
  });

  it("student A's profile endpoint returns A's account, never B's", async () => {
    const { db, idA, emailA, cookieA } = await twoStudents();
    const me = await getCurrentUser(db.asAuthDb(), cookieA);
    expect(me.id).toBe(idA);
    expect(me.email).toBe(emailA);
    // The response shape never carries another user's id or email.
    expect(JSON.stringify(me)).not.toContain("b@example.com");
  });
});

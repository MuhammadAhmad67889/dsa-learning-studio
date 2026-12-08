// Scenario 4 — guests cannot access restricted resources.
// Covers the fourth required verification scenario: every protected
// service/API call with no session throws 401, while the deliberately
// public reads (lesson list, lesson detail, problem statement) still
// answer 200 — the test names that boundary on purpose.

import { describe, expect, it } from "vitest";
import { getCurrentUser, listUserSessions } from "../../src/lib/auth-service";
import { getAuthorizedUserWithDb } from "../../src/lib/authorize";
import {
  getLessonDetailApi,
  getProgressApi,
  listBookmarksApi,
  listLessonsApi,
} from "../../src/lib/lesson-api";
import {
  getProblemApi,
  listSubmissionsApi,
  runProblemApi,
  submitProblemApi,
} from "../../src/lib/problem-api";
import {
  getAchievementsApi,
  getQuizApi,
  listQuizAttemptsApi,
  submitQuizApi,
} from "../../src/lib/quiz-api";
import { requireOwnOrRole } from "../../src/lib/rbac";
import {
  LESSON_SLUG,
  MODULE_SLUG,
  PROBLEM_SLUG,
  twoStudents,
} from "./helpers";

const GUEST: string | null = null;

describe("Scenario 4 — guests cannot access restricted resources", () => {
  it("a guest gets 401 from dashboard data and progress", async () => {
    const { db } = await twoStudents();
    await expect(getProgressApi(db.asLessonApiDb(), GUEST)).rejects.toMatchObject({
      status: 401,
    });
    // The ownership check itself refuses a guest before any row is read.
    expect(() => requireOwnOrRole(null, "some-user-id", "ADMIN")).toThrow(
      expect.objectContaining({ status: 401 })
    );
  });

  it("a guest gets 401 from bookmarks", async () => {
    const { db } = await twoStudents();
    await expect(listBookmarksApi(db.asLessonApiDb(), GUEST)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("a guest gets 401 from quiz fetch, quiz submit and quiz attempts", async () => {
    const { db } = await twoStudents();
    const apiDb = db.asQuizApiDb();
    await expect(getQuizApi(apiDb, GUEST, MODULE_SLUG, LESSON_SLUG)).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      submitQuizApi(apiDb, GUEST, MODULE_SLUG, LESSON_SLUG, { answers: [0, 0, 0, 0, 0] })
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      listQuizAttemptsApi(apiDb, GUEST, MODULE_SLUG, LESSON_SLUG)
    ).rejects.toMatchObject({ status: 401 });
  });

  it("a guest gets 401 from problem run, problem submit and submissions", async () => {
    const { db } = await twoStudents();
    const apiDb = db.asProblemApiDb();
    await expect(
      runProblemApi(apiDb, GUEST, PROBLEM_SLUG, { code: "x", language: "javascript" })
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      submitProblemApi(apiDb, GUEST, PROBLEM_SLUG, { code: "x", language: "javascript" })
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      listSubmissionsApi(apiDb, GUEST, PROBLEM_SLUG, {})
    ).rejects.toMatchObject({ status: 401 });
  });

  it("a guest gets 401 from achievements", async () => {
    const { db } = await twoStudents();
    await expect(getAchievementsApi(db.asQuizApiDb(), GUEST)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("a guest gets 401 from the admin area and from account pages", async () => {
    const { db } = await twoStudents();
    await expect(
      getAuthorizedUserWithDb(db.asAuthDb(), GUEST, "ADMIN")
    ).rejects.toMatchObject({ status: 401 });
    await expect(getCurrentUser(db.asAuthDb(), GUEST)).rejects.toMatchObject({
      status: 401,
    });
    await expect(listUserSessions(db.asAuthDb(), GUEST)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("the public boundary still holds: lessons and problem statements are readable by guests", async () => {
    const { db } = await twoStudents();
    const lessons = await listLessonsApi(db.asLessonApiDb(), GUEST);
    expect(lessons.status).toBe(200);
    const detail = await getLessonDetailApi(db.asLessonApiDb(), GUEST, MODULE_SLUG, LESSON_SLUG);
    expect(detail.status).toBe(200);
    const problem = await getProblemApi(db.asProblemApiDb(), GUEST, PROBLEM_SLUG);
    expect(problem.status).toBe(200);
    // The public problem view never carries hidden test cases.
    expect(JSON.stringify(problem.body)).not.toContain("isHidden");
  });
});

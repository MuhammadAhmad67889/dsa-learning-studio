import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENT_DEFINITIONS,
  getUserAchievements,
} from "../src/lib/achievements";
import { submitQuiz } from "../src/lib/quizzes";
import { TokenBucketRateLimiter } from "../src/lib/rate-limit";
import { FakeDb, seedFakeCurriculum } from "./fake-db";

const DAY_MS = 24 * 60 * 60 * 1000;

function seededDb(): FakeDb {
  const db = new FakeDb();
  seedFakeCurriculum(db);
  return db;
}

async function userIdFor(db: FakeDb): Promise<string> {
  const user = await db.user.create({
    data: {
      email: "student@example.com",
      passwordHash: "hash",
      role: "STUDENT",
      emailVerified: true,
    },
  });
  return user.id;
}

async function completeLessons(
  db: FakeDb,
  userId: string,
  count: number,
  startAt: Date = new Date()
): Promise<Date[]> {
  const dates: Date[] = [];
  for (let index = 0; index < count; index += 1) {
    const completedAt = new Date(startAt.getTime() + index * 1000);
    await db.progress.create({
      data: {
        userId,
        lessonId: db.lessons[index].id,
        completedAt,
      },
    });
    dates.push(completedAt);
  }
  return dates;
}

function achievement(
  result: Awaited<ReturnType<typeof getUserAchievements>>,
  id: string
) {
  const found = result.achievements.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Missing achievement ${id}`);
  }
  return found;
}

function correctAnswers(db: FakeDb, quizId: string): number[] {
  return db.quizQuestions
    .filter((question) => question.quizId === quizId)
    .sort((a, b) => a.order - b.order)
    .map((question) => question.correctIndex);
}

async function perfectAttempt(
  db: FakeDb,
  userId: string,
  quizId: string
): Promise<void> {
  await submitQuiz(db.asQuizzesDb(), userId, quizId, correctAnswers(db, quizId), {
    limiter: new TokenBucketRateLimiter(),
  });
}

describe("achievements (fake DB)", () => {
  it("lists every definition, none earned for a fresh user", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const result = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(result.totalCount).toBe(ACHIEVEMENT_DEFINITIONS.length);
    expect(result.earnedCount).toBe(0);
    for (const item of result.achievements) {
      expect(item.earned).toBe(false);
      expect(item.earnedAt).toBeNull();
      expect(item.progressText.length).toBeGreaterThan(0);
    }
  });

  it("earns First Steps on the first completion, with its date", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const [completedAt] = await completeLessons(db, userId, 1);
    const result = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(result, "first-steps").earned).toBe(true);
    expect(achievement(result, "first-steps").earnedAt).toBe(
      completedAt.toISOString()
    );
    expect(achievement(result, "getting-warm").earned).toBe(false);
    expect(achievement(result, "getting-warm").progressText).toBe(
      "1 of 5 lessons"
    );
  });

  it("earns Getting Warm at 5 and Halfway There at 12 lessons", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const dates = await completeLessons(db, userId, 12);
    const result = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(result, "getting-warm").earned).toBe(true);
    expect(achievement(result, "getting-warm").earnedAt).toBe(
      dates[4].toISOString()
    );
    expect(achievement(result, "halfway-there").earned).toBe(true);
    expect(achievement(result, "halfway-there").earnedAt).toBe(
      dates[11].toISOString()
    );
    expect(achievement(result, "completionist").earned).toBe(false);
    expect(achievement(result, "completionist").progressText).toBe(
      "12 of 24 lessons"
    );
  });

  it("earns Completionist only when all 24 lessons are done", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const dates = await completeLessons(db, userId, 24);
    const result = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(result, "completionist").earned).toBe(true);
    expect(achievement(result, "completionist").earnedAt).toBe(
      dates[23].toISOString()
    );
    expect(result.earnedCount).toBe(4);
  });

  it("recomputes: a new completion earns the achievement on the next read", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const achievementsDb = db.asAchievementsDb();
    const before = await getUserAchievements(achievementsDb, userId);
    expect(achievement(before, "first-steps").earned).toBe(false);
    await completeLessons(db, userId, 1);
    const after = await getUserAchievements(achievementsDb, userId);
    expect(achievement(after, "first-steps").earned).toBe(true);
  });

  it("earns Quiz Whiz on a perfect quiz, not on 4 out of 5", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const quizId = "quiz-arrays-the-basics";
    const answers = correctAnswers(db, quizId);
    answers[0] = (answers[0] + 1) % 4;
    await submitQuiz(db.asQuizzesDb(), userId, quizId, answers, {
      limiter: new TokenBucketRateLimiter(),
    });
    const before = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(before, "quiz-whiz").earned).toBe(false);
    await perfectAttempt(db, userId, quizId);
    const after = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(after, "quiz-whiz").earned).toBe(true);
    expect(achievement(after, "quiz-whiz").earnedAt).not.toBeNull();
    expect(achievement(after, "perfect-ten").earned).toBe(false);
    expect(achievement(after, "perfect-ten").progressText).toBe(
      "1 of 5 perfect quizzes"
    );
  });

  it("earns Perfect Ten on perfect scores across 5 different quizzes", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const quizIds = db.lessons
      .slice(0, 5)
      .map((lesson) => `quiz-${lesson.slug}`);
    for (const quizId of quizIds.slice(0, 4)) {
      await perfectAttempt(db, userId, quizId);
    }
    const before = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(before, "perfect-ten").earned).toBe(false);
    // A second perfect score on the same quiz does not count again.
    await perfectAttempt(db, userId, quizIds[0]);
    const stillNot = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(stillNot, "perfect-ten").earned).toBe(false);
    await perfectAttempt(db, userId, quizIds[4]);
    const after = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(after, "perfect-ten").earned).toBe(true);
    expect(achievement(after, "perfect-ten").earnedAt).not.toBeNull();
  });

  it("earns Problem Solver at 1 and Tenacious at 10 accepted submissions", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const problemId = db.problems[0].id;
    for (let index = 0; index < 10; index += 1) {
      await db.submission.create({
        data: {
          userId,
          problemId,
          code: "return 1;",
          language: "javascript",
          status: index === 0 ? "WRONG_ANSWER" : "ACCEPTED",
        },
      });
    }
    const afterOne = await getUserAchievements(db.asAchievementsDb(), userId);
    // The first row was wrong, so 9 of 10 are accepted here.
    expect(achievement(afterOne, "problem-solver").earned).toBe(true);
    expect(achievement(afterOne, "tenacious").earned).toBe(false);
    expect(achievement(afterOne, "tenacious").progressText).toBe(
      "9 of 10 accepted submissions"
    );
    await db.submission.create({
      data: {
        userId,
        problemId,
        code: "return 1;",
        language: "javascript",
        status: "ACCEPTED",
      },
    });
    const afterTen = await getUserAchievements(db.asAchievementsDb(), userId);
    expect(achievement(afterTen, "tenacious").earned).toBe(true);
    expect(achievement(afterTen, "tenacious").earnedAt).not.toBeNull();
  });

  it("earns the 3-day streak from three consecutive study days", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const now = new Date("2026-12-07T12:00:00.000Z");
    for (let index = 0; index < 3; index += 1) {
      await db.progress.create({
        data: {
          userId,
          lessonId: db.lessons[index].id,
          completedAt: new Date(now.getTime() - (2 - index) * DAY_MS),
        },
      });
    }
    const result = await getUserAchievements(db.asAchievementsDb(), userId, now);
    expect(achievement(result, "streak-3").earned).toBe(true);
    expect(achievement(result, "streak-3").earnedAt).toBe(
      now.toISOString()
    );
    expect(achievement(result, "streak-7").earned).toBe(false);
    expect(achievement(result, "streak-7").progressText).toContain("need 7");
  });

  it("earns the 7-day streak from seven consecutive study days", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const now = new Date("2026-12-07T12:00:00.000Z");
    for (let index = 0; index < 7; index += 1) {
      await db.progress.create({
        data: {
          userId,
          lessonId: db.lessons[index].id,
          completedAt: new Date(now.getTime() - (6 - index) * DAY_MS),
        },
      });
    }
    const result = await getUserAchievements(db.asAchievementsDb(), userId, now);
    expect(achievement(result, "streak-3").earned).toBe(true);
    expect(achievement(result, "streak-7").earned).toBe(true);
    expect(achievement(result, "streak-7").earnedAt).toBe(now.toISOString());
  });

  it("does not earn a streak when a gap day breaks the run", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const now = new Date("2026-12-07T12:00:00.000Z");
    // Today, yesterday, and three days ago: a gap breaks the run at 2.
    for (const daysAgo of [0, 1, 3]) {
      await db.progress.create({
        data: {
          userId,
          lessonId: db.lessons[daysAgo].id,
          completedAt: new Date(now.getTime() - daysAgo * DAY_MS),
        },
      });
    }
    const result = await getUserAchievements(db.asAchievementsDb(), userId, now);
    expect(achievement(result, "streak-3").earned).toBe(false);
    expect(achievement(result, "streak-3").progressText).toContain("need 3");
  });
});

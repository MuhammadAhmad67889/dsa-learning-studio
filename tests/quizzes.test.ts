import { describe, expect, it } from "vitest";
import {
  getBestQuizScore,
  getQuizForLesson,
  getQuizWithAnswers,
  listQuizAttempts,
  submitQuiz,
} from "../src/lib/quizzes";
import { TokenBucketRateLimiter } from "../src/lib/rate-limit";
import { ValidationError } from "../src/lib/validate";
import { FakeDb, seedFakeCurriculum } from "./fake-db";

const LESSON_SLUG = "arrays-the-basics";
const QUIZ_ID = `quiz-${LESSON_SLUG}`;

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

/** The stored correct answers for a quiz, in question order. */
function correctAnswers(db: FakeDb, quizId: string): number[] {
  return db.quizQuestions
    .filter((question) => question.quizId === quizId)
    .sort((a, b) => a.order - b.order)
    .map((question) => question.correctIndex);
}

/** Wrong on purpose: the opposite end of the option list. */
function wrongAnswers(db: FakeDb, quizId: string): number[] {
  return correctAnswers(db, quizId).map((answer) => (answer + 1) % 4);
}

describe("quiz service (fake DB)", () => {
  it("returns the public quiz without answers or explanations", async () => {
    const db = seededDb();
    const quiz = await getQuizForLesson(db.asQuizzesDb(), `lesson-${LESSON_SLUG}`);
    expect(quiz.id).toBe(QUIZ_ID);
    expect(quiz.questions).toHaveLength(5);
    for (const question of quiz.questions) {
      expect(question.options).toHaveLength(4);
    }
    const serialized = JSON.stringify(quiz);
    expect(serialized).not.toContain("correctIndex");
    expect(serialized).not.toContain("explanation");
    // A real explanation phrase from the seed must not leak either.
    expect(serialized).not.toContain("zero-indexed");
  });

  it("keeps the full quiz server-only, with answers and explanations", async () => {
    const db = seededDb();
    const quiz = await getQuizWithAnswers(db.asQuizzesDb(), `lesson-${LESSON_SLUG}`);
    expect(quiz.questions).toHaveLength(5);
    for (const question of quiz.questions) {
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThanOrEqual(3);
      expect(question.explanation.length).toBeGreaterThan(0);
    }
  });

  it("scores 5/5 when every answer is right", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const result = await submitQuiz(
      db.asQuizzesDb(),
      userId,
      QUIZ_ID,
      correctAnswers(db, QUIZ_ID),
      { limiter: new TokenBucketRateLimiter() }
    );
    expect(result.score).toBe(5);
    expect(result.total).toBe(5);
    expect(result.perQuestion).toHaveLength(5);
    expect(result.perQuestion.every((item) => item.correct)).toBe(true);
    for (const item of result.perQuestion) {
      expect(item.explanation.length).toBeGreaterThan(0);
    }
  });

  it("scores 3/5 when two answers are wrong", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const answers = correctAnswers(db, QUIZ_ID);
    answers[1] = (answers[1] + 1) % 4;
    answers[3] = (answers[3] + 1) % 4;
    const result = await submitQuiz(
      db.asQuizzesDb(),
      userId,
      QUIZ_ID,
      answers,
      { limiter: new TokenBucketRateLimiter() }
    );
    expect(result.score).toBe(3);
    expect(result.perQuestion[1].correct).toBe(false);
    expect(result.perQuestion[3].correct).toBe(false);
    expect(result.perQuestion[0].correct).toBe(true);
  });

  it("scores 0/5 when every answer is wrong", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const result = await submitQuiz(
      db.asQuizzesDb(),
      userId,
      QUIZ_ID,
      wrongAnswers(db, QUIZ_ID),
      { limiter: new TokenBucketRateLimiter() }
    );
    expect(result.score).toBe(0);
    expect(result.perQuestion.every((item) => !item.correct)).toBe(true);
  });

  it("stores the attempt row with the computed score", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const result = await submitQuiz(
      db.asQuizzesDb(),
      userId,
      QUIZ_ID,
      correctAnswers(db, QUIZ_ID),
      { limiter: new TokenBucketRateLimiter() }
    );
    const stored = await listQuizAttempts(db.asQuizzesDb(), userId, QUIZ_ID);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(result.attemptId);
    expect(stored[0].score).toBe(5);
    expect(stored[0].totalQuestions).toBe(5);
    expect(db.auditEvents).toHaveLength(1);
    expect(db.auditEvents[0].type).toBe("quiz_attempt");
    // The audit row records the score, never the answers.
    expect(JSON.stringify(db.auditEvents[0].metadata)).toContain("5");
  });

  it("does not complete the lesson when a quiz is submitted", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    await submitQuiz(db.asQuizzesDb(), userId, QUIZ_ID, correctAnswers(db, QUIZ_ID), {
      limiter: new TokenBucketRateLimiter(),
    });
    expect(db.progressRows).toHaveLength(0);
  });

  it("rejects answers with the wrong length", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const quizzesDb = db.asQuizzesDb();
    await expect(
      submitQuiz(quizzesDb, userId, QUIZ_ID, [0, 1, 2], {
        limiter: new TokenBucketRateLimiter(),
      })
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      submitQuiz(quizzesDb, userId, QUIZ_ID, [0, 1, 2, 3, 0, 1], {
        limiter: new TokenBucketRateLimiter(),
      })
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      submitQuiz(quizzesDb, userId, QUIZ_ID, "not-an-array", {
        limiter: new TokenBucketRateLimiter(),
      })
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.quizAttempts).toHaveLength(0);
  });

  it("rejects out-of-range and non-integer answers", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const quizzesDb = db.asQuizzesDb();
    const base = correctAnswers(db, QUIZ_ID);
    const bad = [
      [4, ...base.slice(1)],
      [-1, ...base.slice(1)],
      [1.5, ...base.slice(1)],
      ["1", ...base.slice(1)],
      [null, ...base.slice(1)],
    ];
    for (const answers of bad) {
      await expect(
        submitQuiz(quizzesDb, userId, QUIZ_ID, answers, {
          limiter: new TokenBucketRateLimiter(),
        })
      ).rejects.toBeInstanceOf(ValidationError);
    }
    expect(db.quizAttempts).toHaveLength(0);
  });

  it("blocks the 6th attempt within an hour (429)", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const quizzesDb = db.asQuizzesDb();
    const limiter = new TokenBucketRateLimiter();
    const answers = correctAnswers(db, QUIZ_ID);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await submitQuiz(quizzesDb, userId, QUIZ_ID, answers, {
        limiter,
      });
      expect(result.score).toBe(5);
    }
    await expect(
      submitQuiz(quizzesDb, userId, QUIZ_ID, answers, { limiter })
    ).rejects.toMatchObject({ status: 429 });
    expect(db.quizAttempts).toHaveLength(5);
  });

  it("returns attempts newest first and the best score", async () => {
    const db = seededDb();
    const userId = await userIdFor(db);
    const quizzesDb = db.asQuizzesDb();
    const limiter = new TokenBucketRateLimiter();
    await submitQuiz(quizzesDb, userId, QUIZ_ID, wrongAnswers(db, QUIZ_ID), {
      limiter,
    });
    await submitQuiz(quizzesDb, userId, QUIZ_ID, correctAnswers(db, QUIZ_ID), {
      limiter,
    });
    const attempts = await listQuizAttempts(quizzesDb, userId, QUIZ_ID);
    expect(attempts).toHaveLength(2);
    expect(attempts[0].score).toBe(5);
    expect(attempts[1].score).toBe(0);
    const best = await getBestQuizScore(quizzesDb, userId, QUIZ_ID);
    expect(best).toEqual({ score: 5, totalQuestions: 5 });
    const nobody = await getBestQuizScore(quizzesDb, "no-such-user", QUIZ_ID);
    expect(nobody).toBeNull();
  });
});

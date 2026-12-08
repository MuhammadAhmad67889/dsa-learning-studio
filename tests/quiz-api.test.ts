import { describe, expect, it } from "vitest";
import {
  getAchievementsApi,
  getQuizApi,
  listQuizAttemptsApi,
  submitQuizApi,
} from "../src/lib/quiz-api";
import { TokenBucketRateLimiter } from "../src/lib/rate-limit";
import { createSession } from "../src/lib/session";
import { ValidationError } from "../src/lib/validate";
import {
  cookieHeaderFor,
  FakeDb,
  seedFakeCurriculum,
  TEST_META,
} from "./fake-db";

const MODULE = "arrays-and-strings";
const LESSON = "arrays-the-basics";
const QUIZ_ID = `quiz-${LESSON}`;

async function signedInDb(
  email = "student@example.com"
): Promise<{ db: FakeDb; cookie: string; userId: string }> {
  const db = new FakeDb();
  seedFakeCurriculum(db);
  const user = await db.user.create({
    data: {
      email,
      passwordHash: "hash",
      role: "STUDENT",
      emailVerified: true,
    },
  });
  const { token } = await createSession(db.asQuizApiDb(), user.id, TEST_META);
  return { db, cookie: cookieHeaderFor(token), userId: user.id };
}

function correctAnswers(db: FakeDb): number[] {
  return db.quizQuestions
    .filter((question) => question.quizId === QUIZ_ID)
    .sort((a, b) => a.order - b.order)
    .map((question) => question.correctIndex);
}

function wrongAnswers(db: FakeDb): number[] {
  return correctAnswers(db).map((answer) => (answer + 1) % 4);
}

describe("quiz API (fake DB)", () => {
  it("refuses a guest fetching the quiz, submitting, or reading attempts (401)", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    const apiDb = db.asQuizApiDb();
    await expect(getQuizApi(apiDb, null, MODULE, LESSON)).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      submitQuizApi(apiDb, null, MODULE, LESSON, {
        answers: [0, 0, 0, 0, 0],
      })
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      listQuizAttemptsApi(apiDb, null, MODULE, LESSON)
    ).rejects.toMatchObject({ status: 401 });
    await expect(getAchievementsApi(apiDb, null)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("lets a student fetch the quiz without answers or explanations", async () => {
    const { db, cookie } = await signedInDb();
    const result = await getQuizApi(db.asQuizApiDb(), cookie, MODULE, LESSON);
    expect(result.status).toBe(200);
    const quiz = result.body.quiz as {
      id: string;
      questions: { question: string; options: string[] }[];
    };
    expect(quiz.id).toBe(QUIZ_ID);
    expect(quiz.questions).toHaveLength(5);
    const serialized = JSON.stringify(result.body);
    expect(serialized).not.toContain("correctIndex");
    expect(serialized).not.toContain("explanation");
    expect(serialized).not.toContain("zero-indexed");
    expect(result.body.bestScore).toBeNull();
  });

  it("lets a student submit and returns the score plus explanations", async () => {
    const { db, cookie } = await signedInDb();
    const apiDb = db.asQuizApiDb();
    const result = await submitQuizApi(
      apiDb,
      cookie,
      MODULE,
      LESSON,
      { answers: correctAnswers(db) },
      { limiter: new TokenBucketRateLimiter() }
    );
    expect(result.status).toBe(200);
    expect(result.body.score).toBe(5);
    expect(result.body.total).toBe(5);
    const perQuestion = result.body.perQuestion as {
      correct: boolean;
      explanation: string;
    }[];
    expect(perQuestion).toHaveLength(5);
    expect(perQuestion.every((item) => item.correct)).toBe(true);
    expect(perQuestion.every((item) => item.explanation.length > 0)).toBe(
      true
    );
    const after = await getQuizApi(apiDb, cookie, MODULE, LESSON);
    expect(after.body.bestScore).toEqual({ score: 5, totalQuestions: 5 });
  });

  it("ignores a manipulated score in the request body", async () => {
    const { db, cookie } = await signedInDb();
    const apiDb = db.asQuizApiDb();
    // Every answer is wrong, so the real score is 0 — but the body
    // claims 5. The stored attempt must use the computed score.
    const result = await submitQuizApi(
      apiDb,
      cookie,
      MODULE,
      LESSON,
      { answers: wrongAnswers(db), score: 5 },
      { limiter: new TokenBucketRateLimiter() }
    );
    expect(result.body.score).toBe(0);
    expect(db.quizAttempts).toHaveLength(1);
    expect(db.quizAttempts[0].score).toBe(0);
    expect(db.quizAttempts[0].totalQuestions).toBe(5);
  });

  it("rejects a submission with the wrong number of answers (400)", async () => {
    const { db, cookie } = await signedInDb();
    // ValidationError has no status field itself; the route layer turns
    // it into a 400 response (see http.ts errorResponse).
    await expect(
      submitQuizApi(db.asQuizApiDb(), cookie, MODULE, LESSON, {
        answers: [0, 1],
      })
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.quizAttempts).toHaveLength(0);
  });

  it("blocks the 6th submit in an hour with 429", async () => {
    const { db, cookie } = await signedInDb();
    const apiDb = db.asQuizApiDb();
    const limiter = new TokenBucketRateLimiter();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await submitQuizApi(
        apiDb,
        cookie,
        MODULE,
        LESSON,
        { answers: correctAnswers(db) },
        { limiter }
      );
      expect(result.status).toBe(200);
    }
    await expect(
      submitQuizApi(
        apiDb,
        cookie,
        MODULE,
        LESSON,
        { answers: correctAnswers(db) },
        { limiter }
      )
    ).rejects.toMatchObject({ status: 429 });
    expect(db.quizAttempts).toHaveLength(5);
  });

  it("lists only the caller's own attempts, newest first", async () => {
    // Both users live in the same database, like the real app — two
    // separate fake databases would hand out the same ids.
    const db = new FakeDb();
    seedFakeCurriculum(db);
    async function signIn(email: string): Promise<string> {
      const user = await db.user.create({
        data: {
          email,
          passwordHash: "hash",
          role: "STUDENT",
          emailVerified: true,
        },
      });
      const { token } = await createSession(db.asQuizApiDb(), user.id, TEST_META);
      return cookieHeaderFor(token);
    }
    const firstCookie = await signIn("first@example.com");
    const secondCookie = await signIn("second@example.com");
    const apiDb = db.asQuizApiDb();
    const limiter = new TokenBucketRateLimiter();
    await submitQuizApi(apiDb, firstCookie, MODULE, LESSON, {
      answers: wrongAnswers(db),
    }, { limiter });
    await submitQuizApi(apiDb, firstCookie, MODULE, LESSON, {
      answers: correctAnswers(db),
    }, { limiter });
    const own = await listQuizAttemptsApi(apiDb, firstCookie, MODULE, LESSON);
    const attempts = own.body.attempts as { score: number }[];
    expect(attempts).toHaveLength(2);
    expect(attempts[0].score).toBe(5);
    expect(attempts[1].score).toBe(0);
    expect(own.body.bestScore).toEqual({ score: 5, totalQuestions: 5 });
    const other = await listQuizAttemptsApi(
      apiDb,
      secondCookie,
      MODULE,
      LESSON
    );
    expect((other.body.attempts as unknown[])).toHaveLength(0);
    expect(other.body.bestScore).toBeNull();
  });

  it("returns the caller's own achievements, recomputed from real rows", async () => {
    const { db, cookie, userId } = await signedInDb();
    const apiDb = db.asQuizApiDb();
    const before = await getAchievementsApi(apiDb, cookie);
    expect(before.status).toBe(200);
    expect(before.body.earnedCount).toBe(0);
    const achievements = before.body.achievements as { id: string }[];
    expect(achievements.length).toBeGreaterThan(0);
    await db.progress.create({
      data: { userId, lessonId: db.lessons[0].id },
    });
    const after = await getAchievementsApi(apiDb, cookie);
    expect(after.body.earnedCount).toBe(1);
    const firstSteps = (
      after.body.achievements as { id: string; earned: boolean }[]
    ).find((item) => item.id === "first-steps");
    expect(firstSteps?.earned).toBe(true);
  });
});

import { createSession } from "../../src/lib/session";
import { getQuizWithAnswers } from "../../src/lib/quizzes";
import { cookieHeaderFor, FakeDb, seedFakeCurriculum, TEST_META } from "../fake-db";

/**
 * Shared setup for the Phase 6 security scenario tests.
 *
 * Two real student accounts on one fake database seeded with the real
 * curriculum, so every test can ask "can student A reach student B's
 * stuff?" with the same fixtures the earlier phases used.
 */

export const MODULE_SLUG = "arrays-and-strings";
export const LESSON_SLUG = "arrays-the-basics";
export const LESSON_ID = "lesson-arrays-the-basics";
export const QUIZ_ID = "quiz-arrays-the-basics";
export const PROBLEM_SLUG = "reverse-an-array";

export const PASSWORD = "learn-dsa-1";

export interface TwoStudents {
  db: FakeDb;
  idA: string;
  idB: string;
  emailA: string;
  emailB: string;
  cookieA: string;
  cookieB: string;
  tokenA: string;
  tokenB: string;
}

/** Two students, each with one session, on a seeded fake database. */
export async function twoStudents(): Promise<TwoStudents> {
  const db = new FakeDb();
  seedFakeCurriculum(db);
  const userA = await db.user.create({
    data: {
      email: "a@example.com",
      passwordHash: "hash-a",
      role: "STUDENT",
      emailVerified: true,
    },
  });
  const userB = await db.user.create({
    data: {
      email: "b@example.com",
      passwordHash: "hash-b",
      role: "STUDENT",
      emailVerified: true,
    },
  });
  const sessionA = await createSession(db.asAuthDb(), userA.id, TEST_META);
  const sessionB = await createSession(db.asAuthDb(), userB.id, TEST_META);
  return {
    db,
    idA: userA.id,
    idB: userB.id,
    emailA: userA.email,
    emailB: userB.email,
    cookieA: cookieHeaderFor(sessionA.token),
    cookieB: cookieHeaderFor(sessionB.token),
    tokenA: sessionA.token,
    tokenB: sessionB.token,
  };
}

/** Promotes a user in the fake database to ADMIN (test setup only). */
export async function makeAdmin(db: FakeDb, userId: string): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { role: "ADMIN" } });
}

/** One wrong answer per question, derived from the stored answers. */
export async function wrongAnswers(db: FakeDb): Promise<number[]> {
  const quiz = await getQuizWithAnswers(db.asQuizzesDb(), LESSON_ID);
  return quiz.questions.map(
    (question) => (question.correctIndex + 1) % 4
  );
}

/** One right answer per question, derived from the stored answers. */
export async function rightAnswers(db: FakeDb): Promise<number[]> {
  const quiz = await getQuizWithAnswers(db.asQuizzesDb(), LESSON_ID);
  return quiz.questions.map((question) => question.correctIndex);
}

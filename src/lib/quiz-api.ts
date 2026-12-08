import type { AchievementsDb, LessonsDb, QuizzesDb, SessionDb } from "./db";
import { getUserAchievements } from "./achievements";
import { getLessonBySlug, NotFoundError } from "./lessons";
import {
  getBestQuizScore,
  getQuizForLesson,
  listQuizAttempts,
  submitQuiz,
  type QuizSubmitOptions,
} from "./quizzes";
import { requireRole } from "./rbac";
import { requireAuth } from "./session";

/**
 * The logic behind the quiz and achievement API routes, kept separate
 * from the route handlers so tests can run it against a fake database.
 * Route handlers are thin wrappers: they call one function here and
 * turn the result into a response. Every function returns { status, body }.
 *
 * CSRF and the generic API rate limit run in the proxy before any of
 * these are reached. Auth is checked here, per call. Quiz answers are
 * never in any response before submission: getQuizForLesson strips
 * them, and submitQuiz is the only function that returns explanations.
 */

export type QuizApiDb = LessonsDb &
  QuizzesDb &
  AchievementsDb &
  SessionDb;

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

async function signedInStudent(
  db: QuizApiDb,
  cookieHeader: string | null
): Promise<{ id: string; role: string }> {
  const found = await requireAuth(db, cookieHeader);
  requireRole(found.user, "STUDENT", "INSTRUCTOR", "ADMIN");
  return found.user;
}

async function resolveQuizId(
  db: QuizApiDb,
  moduleSlug: string,
  lessonSlug: string
): Promise<{ lessonId: string; quizId: string }> {
  const row = await getLessonBySlug(db, moduleSlug, lessonSlug);
  const quiz = await getQuizForLesson(db, row.id);
  return { lessonId: row.id, quizId: quiz.id };
}

export interface QuizSubmitBody {
  answers: unknown;
  /** Deliberately ignored: a score sent by the browser is never read.
   * The server computes the score from the stored answers. */
  score?: unknown;
}

/** GET /api/lessons/[module]/[lesson]/quiz — questions only, no
 * answers and no explanations. Signed-in only; guests get 401. */
export async function getQuizApi(
  db: QuizApiDb,
  cookieHeader: string | null,
  moduleSlug: string,
  lessonSlug: string
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const row = await getLessonBySlug(db, moduleSlug, lessonSlug);
  const quiz = await getQuizForLesson(db, row.id);
  const best = await getBestQuizScore(db, user.id, quiz.id);
  return { status: 200, body: { quiz, bestScore: best } };
}

/** POST /api/lessons/[module]/[lesson]/quiz/submit — server-scored.
 * The body may contain a `score` field; it is ignored. */
export async function submitQuizApi(
  db: QuizApiDb,
  cookieHeader: string | null,
  moduleSlug: string,
  lessonSlug: string,
  body: QuizSubmitBody,
  options: QuizSubmitOptions = {}
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const { quizId } = await resolveQuizId(db, moduleSlug, lessonSlug);
  const result = await submitQuiz(db, user.id, quizId, body.answers, options);
  return {
    status: 200,
    body: {
      attemptId: result.attemptId,
      score: result.score,
      total: result.total,
      perQuestion: result.perQuestion,
      completedAt: result.completedAt.toISOString(),
    },
  };
}

/** GET /api/lessons/[module]/[lesson]/quiz/attempts — the caller's
 * own attempts for this quiz, newest first, with their best score. */
export async function listQuizAttemptsApi(
  db: QuizApiDb,
  cookieHeader: string | null,
  moduleSlug: string,
  lessonSlug: string
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const { quizId } = await resolveQuizId(db, moduleSlug, lessonSlug);
  const attempts = await listQuizAttempts(db, user.id, quizId);
  const best = await getBestQuizScore(db, user.id, quizId);
  return {
    status: 200,
    body: {
      attempts: attempts.map((attempt) => ({
        id: attempt.id,
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        completedAt: attempt.completedAt.toISOString(),
      })),
      bestScore: best,
    },
  };
}

/** GET /api/achievements — the caller's own achievements, recomputed
 * from their real progress, attempts and submissions. There is no
 * route for reading another user's achievements. */
export async function getAchievementsApi(
  db: QuizApiDb,
  cookieHeader: string | null
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const result = await getUserAchievements(db, user.id);
  return { status: 200, body: { ...result } };
}

export { NotFoundError };

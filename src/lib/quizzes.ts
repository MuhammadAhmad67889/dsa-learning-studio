import { logAudit } from "./audit";
import type { QuizzesDb } from "./db";
import { NotFoundError } from "./lessons";
import {
  QUIZ_SUBMIT_RATE_LIMIT,
  TokenBucketRateLimiter,
} from "./rate-limit";
import { ValidationError } from "./validate";

/**
 * Quizzes: one 5-question quiz per lesson, scored on the server only.
 *
 * The split is deliberate: getQuizForLesson returns the questions
 * WITHOUT correctIndex and WITHOUT explanations, so the browser never
 * sees the answers before submitting. submitQuiz loads the full quiz
 * from the database, scores the submitted answer indexes against the
 * stored correctIndex, and only then returns explanations — one per
 * question, after the attempt is recorded. A quiz attempt never
 * completes the lesson; completing is a separate explicit action.
 */

/** The shared quiz limiter for the running server. Tests pass their
 * own instance so one test cannot starve another. */
export const quizRateLimiter = new TokenBucketRateLimiter();

export class QuizRateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super(
      `Too many quiz attempts. Please wait ${retryAfterSeconds} seconds and try again.`
    );
    this.name = "QuizRateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface PublicQuizQuestion {
  id: string;
  question: string;
  options: string[];
  order: number;
}

export interface PublicQuiz {
  id: string;
  lessonId: string;
  questions: PublicQuizQuestion[];
}

interface StoredQuizQuestion {
  id: string;
  question: string;
  options: unknown;
  correctIndex: number;
  explanation: string;
  order: number;
}

interface StoredQuiz {
  id: string;
  lessonId: string;
  questions: StoredQuizQuestion[];
}

export interface QuizResultPerQuestion {
  correct: boolean;
  explanation: string;
}

export interface QuizSubmitResult {
  attemptId: string;
  score: number;
  total: number;
  perQuestion: QuizResultPerQuestion[];
  completedAt: Date;
}

export interface QuizAttemptSummary {
  id: string;
  score: number;
  totalQuestions: number;
  completedAt: Date;
}

export interface QuizSubmitOptions {
  limiter?: TokenBucketRateLimiter;
}

function readOptions(options: unknown): string[] {
  if (!Array.isArray(options)) {
    return [];
  }
  return options.filter(
    (option): option is string => typeof option === "string"
  );
}

async function loadQuizWithQuestions(
  db: QuizzesDb,
  where: { id: string } | { lessonId: string }
): Promise<StoredQuiz> {
  const row = (await db.quiz.findUnique({
    where,
    include: { questions: { orderBy: { order: "asc" } } },
  })) as unknown as StoredQuiz | null;
  if (!row) {
    throw new NotFoundError("That quiz does not exist.");
  }
  return {
    id: row.id,
    lessonId: row.lessonId,
    questions: (row.questions ?? [])
      .slice()
      .sort((a, b) => a.order - b.order),
  };
}

/** The public view of a lesson's quiz: questions and options only.
 * correctIndex and explanations are stripped here, never sent out. */
export async function getQuizForLesson(
  db: QuizzesDb,
  lessonId: string
): Promise<PublicQuiz> {
  const quiz = await loadQuizWithQuestions(db, { lessonId });
  return {
    id: quiz.id,
    lessonId: quiz.lessonId,
    questions: quiz.questions.map((question) => ({
      id: question.id,
      question: question.question,
      options: readOptions(question.options),
      order: question.order,
    })),
  };
}

/**
 * Server-only: the quiz with answers and explanations. Never call this
 * from a route that returns its result to the browser; submitQuiz uses
 * it to score, and nothing else should.
 */
export async function getQuizWithAnswers(
  db: QuizzesDb,
  lessonId: string
): Promise<StoredQuiz> {
  return loadQuizWithQuestions(db, { lessonId });
}

/**
 * Checks the submitted answers: an array with exactly one entry per
 * question, each a whole number from 0 to 3 (the four option indexes).
 * Anything else is a 400 — the server never guesses what was meant.
 */
export function validateQuizAnswers(
  answers: unknown,
  questionCount: number
): number[] {
  if (!Array.isArray(answers)) {
    throw new ValidationError(["answers must be an array of option indexes."]);
  }
  if (answers.length !== questionCount) {
    throw new ValidationError([
      `answers must have exactly ${questionCount} entries, one per question.`,
    ]);
  }
  const checked: number[] = [];
  for (let index = 0; index < answers.length; index += 1) {
    const answer = answers[index];
    if (
      typeof answer !== "number" ||
      !Number.isInteger(answer) ||
      answer < 0 ||
      answer > 3
    ) {
      throw new ValidationError([
        `answers[${index}] must be a whole number from 0 to 3.`,
      ]);
    }
    checked.push(answer);
  }
  return checked;
}

/**
 * Scores a quiz attempt on the server. The score is computed here from
 * the stored correctIndex values — a score sent by the browser is
 * never read, so it cannot be faked. The attempt row and an audit
 * event are written before the result is returned.
 */
export async function submitQuiz(
  db: QuizzesDb,
  userId: string,
  quizId: string,
  answers: unknown,
  submitOptions: QuizSubmitOptions = {}
): Promise<QuizSubmitResult> {
  const quiz = await loadQuizWithQuestions(db, { id: quizId });
  const checked = validateQuizAnswers(answers, quiz.questions.length);
  const limiter = submitOptions.limiter ?? quizRateLimiter;
  const limit = limiter.check(
    `quiz-submit:${userId}:${quizId}`,
    QUIZ_SUBMIT_RATE_LIMIT.limit,
    QUIZ_SUBMIT_RATE_LIMIT.windowMs
  );
  if (!limit.allowed) {
    throw new QuizRateLimitError(limit.retryAfterSeconds);
  }
  const perQuestion: QuizResultPerQuestion[] = quiz.questions.map(
    (question, index) => ({
      correct: checked[index] === question.correctIndex,
      explanation: question.explanation,
    })
  );
  const score = perQuestion.filter((item) => item.correct).length;
  const attempt = (await db.quizAttempt.create({
    data: {
      userId,
      quizId,
      answers: checked,
      score,
      totalQuestions: quiz.questions.length,
    },
  })) as unknown as { id: string; completedAt: Date };
  await logAudit(db, {
    userId,
    type: "quiz_attempt",
    outcome: "success",
    resourceId: quizId,
    severity: "info",
    metadata: { score, totalQuestions: quiz.questions.length },
  });
  return {
    attemptId: attempt.id,
    score,
    total: quiz.questions.length,
    perQuestion,
    completedAt: attempt.completedAt,
  };
}

/** The caller's own attempts for one quiz, newest first. */
export async function listQuizAttempts(
  db: QuizzesDb,
  userId: string,
  quizId: string
): Promise<QuizAttemptSummary[]> {
  const rows = (await db.quizAttempt.findMany({
    where: { userId, quizId },
    orderBy: { completedAt: "desc" },
  })) as unknown as {
    id: string;
    score: number;
    totalQuestions: number;
    completedAt: Date;
  }[];
  return rows.map((row) => ({
    id: row.id,
    score: row.score,
    totalQuestions: row.totalQuestions,
    completedAt: row.completedAt,
  }));
}

/** The caller's best score for one quiz, or null when never attempted. */
export async function getBestQuizScore(
  db: QuizzesDb,
  userId: string,
  quizId: string
): Promise<{ score: number; totalQuestions: number } | null> {
  const attempts = await listQuizAttempts(db, userId, quizId);
  if (attempts.length === 0) {
    return null;
  }
  const best = attempts.reduce((top, attempt) =>
    attempt.score > top.score ? attempt : top
  );
  return { score: best.score, totalQuestions: best.totalQuestions };
}

import type { PrismaClient } from "@prisma/client";

/**
 * The slice of the database the auth code touches. Route handlers pass the
 * real Prisma client (cast once, in one place); tests pass a fake that
 * implements the same methods, so auth logic is testable without a live
 * database.
 */
export type AuthDb = Pick<
  PrismaClient,
  | "user"
  | "session"
  | "passwordResetToken"
  | "emailVerificationCode"
  | "mfaRecoveryCode"
  | "auditEvent"
>;

export type SessionDb = Pick<PrismaClient, "session" | "user">;

export type AuditDb = Pick<PrismaClient, "auditEvent">;

/** What the admin service touches: users, sessions, audit rows, content. */
export type AdminDb = Pick<
  PrismaClient,
  "user" | "session" | "auditEvent" | "contentChange"
>;

/** What the content-change log touches. */
export type ContentDb = Pick<PrismaClient, "contentChange">;

/** What the lesson, progress and bookmark code touches. */
export type LessonsDb = Pick<
  PrismaClient,
  | "module"
  | "lesson"
  | "problem"
  | "testCase"
  | "quiz"
  | "quizQuestion"
  | "progress"
  | "bookmark"
  | "auditEvent"
>;

/** What the problem and submission code touches. */
export type ProblemsDb = Pick<
  PrismaClient,
  "problem" | "testCase" | "submission" | "auditEvent" | "lesson" | "module"
>;

/** What the quiz code touches: quizzes, questions, attempts, audit. */
export type QuizzesDb = Pick<
  PrismaClient,
  "quiz" | "quizQuestion" | "quizAttempt" | "auditEvent" | "lesson"
>;

/** What the achievement code reads: progress, attempts, submissions. */
export type AchievementsDb = Pick<
  PrismaClient,
  "progress" | "quizAttempt" | "submission" | "lesson"
>;

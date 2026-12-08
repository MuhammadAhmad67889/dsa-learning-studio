import { prisma } from "./prisma";
import type { AchievementsDb, AdminDb, AuthDb, ContentDb, LessonsDb, ProblemsDb, QuizzesDb, SessionDb } from "./db";
import type { LessonApiDb } from "./lesson-api";
import type { ProblemApiDb } from "./problem-api";
import type { QuizApiDb } from "./quiz-api";

/**
 * Thin wiring between the Prisma singleton and the auth code. The auth
 * functions take a database parameter so tests can pass a fake; this file
 * is the only place that binds them to the real client.
 */
export const authDb: AuthDb = prisma as unknown as AuthDb;
export const sessionDb: SessionDb = prisma as unknown as SessionDb;
export const adminDb: AdminDb = prisma as unknown as AdminDb;
export const contentDb: ContentDb = prisma as unknown as ContentDb;
export const lessonsDb: LessonsDb = prisma as unknown as LessonsDb;
export const lessonApiDb: LessonApiDb = prisma as unknown as LessonApiDb;
export const problemsDb: ProblemsDb = prisma as unknown as ProblemsDb;
export const problemApiDb: ProblemApiDb = prisma as unknown as ProblemApiDb;
export const quizzesDb: QuizzesDb = prisma as unknown as QuizzesDb;
export const achievementsDb: AchievementsDb =
  prisma as unknown as AchievementsDb;
export const quizApiDb: QuizApiDb = prisma as unknown as QuizApiDb;

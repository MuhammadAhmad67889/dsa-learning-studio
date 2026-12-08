import type { AdminDb, AuthDb, LessonsDb, ProblemsDb } from "../src/lib/db";
import type { AchievementsDb, QuizzesDb } from "../src/lib/db";
import type { LessonApiDb } from "../src/lib/lesson-api";
import type { ProblemApiDb } from "../src/lib/problem-api";
import type { QuizApiDb } from "../src/lib/quiz-api";
import { modules as curriculumModules } from "../prisma/seed-data/curriculum";

/**
 * In-memory stand-in for Prisma, used by the auth tests. It implements
 * only the delegate methods the auth code calls, with simple equality
 * matching on `where` (plus null and `in`). Nothing here touches a real
 * database.
 */

export interface FakeUser extends Row {
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  mfaSecret: string | null;
  mfaEnabled: boolean;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface FakeSession extends Row {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  ip: string;
  userAgent: string;
  createdAt: Date;
}

export interface FakeResetToken extends Row {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface FakeEmailCode extends Row {
  id: string;
  codeHash: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
  attempts: number;
  createdAt: Date;
}

export interface FakeRecoveryCode extends Row {
  id: string;
  codeHash: string;
  userId: string;
  usedAt: Date | null;
  createdAt: Date;
}

export interface FakeAudit extends Row {
  id: string;
  userId: string | null;
  type: string;
  outcome: string;
  resourceId: string | null;
  ip: string | null;
  userAgent: string | null;
  severity: string;
  metadata: unknown;
  createdAt: Date;
}

export interface FakeContentChange extends Row {
  id: string;
  userId: string;
  entityType: string;
  entityId: string;
  action: string;
  changes: unknown;
  createdAt: Date;
}

export interface FakeModule extends Row {
  id: string;
  slug: string;
  title: string;
  description: string;
  order: number;
}

export interface FakeLesson extends Row {
  id: string;
  slug: string;
  moduleId: string;
  title: string;
  description: string;
  order: number;
  content: unknown;
  durationMinutes: number;
}

export interface FakeProblem extends Row {
  id: string;
  slug: string;
  lessonId: string;
  title: string;
  description: string;
  difficulty: string;
  starterCode: string;
  language: string;
  timeLimitMs: number;
  memoryLimitMb: number;
}

export interface FakeTestCase extends Row {
  id: string;
  problemId: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  order: number;
}

export interface FakeSubmission extends Row {
  id: string;
  userId: string;
  problemId: string;
  code: string;
  language: string;
  status: string;
  output: string | null;
  error: string | null;
  runtimeMs: number | null;
  createdAt: Date;
}

export interface FakeQuiz extends Row {
  id: string;
  lessonId: string;
}

export interface FakeQuizQuestion extends Row {
  id: string;
  quizId: string;
  question: string;
  options: unknown;
  correctIndex: number;
  explanation: string;
  order: number;
}

export interface FakeQuizAttempt extends Row {
  id: string;
  userId: string;
  quizId: string;
  answers: unknown;
  score: number;
  totalQuestions: number;
  completedAt: Date;
}

export interface FakeProgress extends Row {
  id: string;
  userId: string;
  lessonId: string;
  completedAt: Date;
}

export interface FakeBookmark extends Row {
  id: string;
  userId: string;
  lessonId: string;
  createdAt: Date;
}

type Row = Record<string, unknown>;

function matchesOperator(actual: unknown, operator: Row): boolean {
  for (const [op, value] of Object.entries(operator)) {
    if (op === "mode") {
      continue;
    }
    if (op === "in") {
      if (!Array.isArray(value) || !value.includes(actual)) {
        return false;
      }
      continue;
    }
    if (op === "contains") {
      const haystack = String(actual ?? "");
      const needle = String(value);
      const insensitive = operator.mode === "insensitive";
      const found = insensitive
        ? haystack.toLowerCase().includes(needle.toLowerCase())
        : haystack.includes(needle);
      if (!found) {
        return false;
      }
      continue;
    }
    if (op === "equals") {
      if (actual !== value) {
        return false;
      }
      continue;
    }
    const actualValue =
      actual instanceof Date ? actual.getTime() : (actual as number);
    const compareValue =
      value instanceof Date ? value.getTime() : (value as number);
    if (op === "gte" && !(actualValue >= compareValue)) {
      return false;
    }
    if (op === "lte" && !(actualValue <= compareValue)) {
      return false;
    }
    if (op === "gt" && !(actualValue > compareValue)) {
      return false;
    }
    if (op === "lt" && !(actualValue < compareValue)) {
      return false;
    }
  }
  return true;
}

const OPERATOR_KEYS = new Set([
  "in",
  "gte",
  "lte",
  "gt",
  "lt",
  "contains",
  "equals",
  "mode",
]);

function matchesWhere(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, value]) => {
    const actual = row[key];
    if (value === null) {
      return actual === null || actual === undefined;
    }
    if (
      typeof value === "object" &&
      value !== null &&
      !(value instanceof Date) &&
      Object.keys(value).some((k) => OPERATOR_KEYS.has(k))
    ) {
      return matchesOperator(actual, value as Row);
    }
    if (actual instanceof Date && value instanceof Date) {
      return actual.getTime() === value.getTime();
    }
    return actual === value;
  });
}

function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      row[key] = value;
    }
  }
}

interface FindManyArgs {
  where?: Row;
  orderBy?: Record<string, "asc" | "desc">;
  take?: number;
  skip?: number;
  include?: Row;
}

/** Sorts by the single orderBy key (createdAt, order, completedAt, ...),
 * then skip/take — shared by the fake delegates. */
function pageRows<T extends Row>(rows: T[], args: FindManyArgs): T[] {
  let result = rows;
  if (args.orderBy) {
    const [[key, direction]] = Object.entries(args.orderBy);
    result = [...result].sort((a, b) => {
      const aValue = a[key];
      const bValue = b[key];
      const aNum =
        aValue instanceof Date ? aValue.getTime() : (aValue as number);
      const bNum =
        bValue instanceof Date ? bValue.getTime() : (bValue as number);
      return direction === "desc" ? bNum - aNum : aNum - bNum;
    });
  }
  if (args.skip !== undefined) {
    result = result.slice(args.skip);
  }
  if (args.take !== undefined) {
    result = result.slice(0, args.take);
  }
  return result;
}

export class FakeDb {
  users: FakeUser[] = [];
  sessions: FakeSession[] = [];
  passwordResetTokens: FakeResetToken[] = [];
  emailVerificationCodes: FakeEmailCode[] = [];
  mfaRecoveryCodes: FakeRecoveryCode[] = [];
  auditEvents: FakeAudit[] = [];
  contentChanges: FakeContentChange[] = [];
  modules: FakeModule[] = [];
  lessons: FakeLesson[] = [];
  problems: FakeProblem[] = [];
  testCases: FakeTestCase[] = [];
  submissions: FakeSubmission[] = [];
  quizzes: FakeQuiz[] = [];
  quizQuestions: FakeQuizQuestion[] = [];
  quizAttempts: FakeQuizAttempt[] = [];
  progressRows: FakeProgress[] = [];
  bookmarks: FakeBookmark[] = [];
  private counter = 0;
  // Attempts created in the same millisecond still need a stable
  // newest-first order, so each one gets a timestamp at least 1 ms
  // after the previous attempt.
  private lastQuizAttemptMs = 0;

  private nextId(): string {
    this.counter += 1;
    return `fake-id-${this.counter}`;
  }

  asAuthDb(): AuthDb {
    return this as unknown as AuthDb;
  }

  asAdminDb(): AdminDb {
    return this as unknown as AdminDb;
  }

  asLessonsDb(): LessonsDb {
    return this as unknown as LessonsDb;
  }

  asProblemsDb(): ProblemsDb {
    return this as unknown as ProblemsDb;
  }

  asProblemApiDb(): ProblemApiDb {
    return this as unknown as ProblemApiDb;
  }

  asLessonApiDb(): LessonApiDb {
    return this as unknown as LessonApiDb;
  }

  asQuizApiDb(): QuizApiDb {
    return this as unknown as QuizApiDb;
  }

  asQuizzesDb(): QuizzesDb {
    return this as unknown as QuizzesDb;
  }

  asAchievementsDb(): AchievementsDb {
    return this as unknown as AchievementsDb;
  }

  user = {
    findUnique: async ({ where }: { where: Row }): Promise<FakeUser | null> => {
      return this.users.find((row) => matchesWhere(row as Row, where)) ?? null;
    },
    findMany: async (args: FindManyArgs = {}): Promise<FakeUser[]> => {
      const rows = this.users.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
    create: async ({ data }: { data: Row }): Promise<FakeUser> => {
      const now = new Date();
      const user: FakeUser = {
        id: this.nextId(),
        email: data.email as string,
        passwordHash: data.passwordHash as string,
        role: (data.role as string) ?? "STUDENT",
        mfaSecret: (data.mfaSecret as string | null) ?? null,
        mfaEnabled: (data.mfaEnabled as boolean) ?? false,
        emailVerified: (data.emailVerified as boolean) ?? false,
        createdAt: now,
        updatedAt: now,
      };
      this.users.push(user);
      return user;
    },
    update: async ({
      where,
      data,
    }: {
      where: Row;
      data: Row;
    }): Promise<FakeUser> => {
      const user = this.users.find((row) => matchesWhere(row as Row, where));
      if (!user) {
        throw new Error("FakeDb: user not found");
      }
      applyData(user as Row, data);
      user.updatedAt = new Date();
      return user;
    },
  };

  session = {
    create: async ({ data }: { data: Row }): Promise<FakeSession> => {
      const session: FakeSession = {
        id: this.nextId(),
        tokenHash: data.tokenHash as string,
        userId: data.userId as string,
        expiresAt: data.expiresAt as Date,
        revokedAt: null,
        ip: data.ip as string,
        userAgent: data.userAgent as string,
        createdAt: new Date(),
      };
      this.sessions.push(session);
      return session;
    },
    findUnique: async ({
      where,
    }: {
      where: Row;
    }): Promise<FakeSession | null> => {
      return (
        this.sessions.find((row) => matchesWhere(row as Row, where)) ?? null
      );
    },
    findMany: async (args: FindManyArgs): Promise<FakeSession[]> => {
      const rows = this.sessions.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
    update: async ({
      where,
      data,
    }: {
      where: Row;
      data: Row;
    }): Promise<FakeSession> => {
      const session = this.sessions.find((row) =>
        matchesWhere(row as Row, where)
      );
      if (!session) {
        throw new Error("FakeDb: session not found");
      }
      applyData(session as Row, data);
      return session;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: Row;
      data: Row;
    }): Promise<{ count: number }> => {
      let count = 0;
      for (const session of this.sessions) {
        if (matchesWhere(session as Row, where)) {
          applyData(session as Row, data);
          count += 1;
        }
      }
      return { count };
    },
  };

  passwordResetToken = {
    create: async ({ data }: { data: Row }): Promise<FakeResetToken> => {
      const token: FakeResetToken = {
        id: this.nextId(),
        tokenHash: data.tokenHash as string,
        userId: data.userId as string,
        expiresAt: data.expiresAt as Date,
        usedAt: null,
        createdAt: new Date(),
      };
      this.passwordResetTokens.push(token);
      return token;
    },
    findUnique: async ({
      where,
    }: {
      where: Row;
    }): Promise<FakeResetToken | null> => {
      return (
        this.passwordResetTokens.find((row) =>
          matchesWhere(row as Row, where)
        ) ?? null
      );
    },
    update: async ({
      where,
      data,
    }: {
      where: Row;
      data: Row;
    }): Promise<FakeResetToken> => {
      const token = this.passwordResetTokens.find((row) =>
        matchesWhere(row as Row, where)
      );
      if (!token) {
        throw new Error("FakeDb: reset token not found");
      }
      applyData(token as Row, data);
      return token;
    },
  };

  emailVerificationCode = {
    create: async ({ data }: { data: Row }): Promise<FakeEmailCode> => {
      const code: FakeEmailCode = {
        id: this.nextId(),
        codeHash: data.codeHash as string,
        userId: data.userId as string,
        expiresAt: data.expiresAt as Date,
        usedAt: null,
        attempts: 0,
        createdAt: new Date(),
      };
      this.emailVerificationCodes.push(code);
      return code;
    },
    findMany: async (args: FindManyArgs): Promise<FakeEmailCode[]> => {
      let rows = this.emailVerificationCodes.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      if (args.orderBy?.createdAt === "desc") {
        rows = [...rows].sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
        );
      }
      if (args.take !== undefined) {
        rows = rows.slice(0, args.take);
      }
      return rows;
    },
    update: async ({
      where,
      data,
    }: {
      where: Row;
      data: Row;
    }): Promise<FakeEmailCode> => {
      const code = this.emailVerificationCodes.find((row) =>
        matchesWhere(row as Row, where)
      );
      if (!code) {
        throw new Error("FakeDb: verification code not found");
      }
      applyData(code as Row, data);
      return code;
    },
  };

  mfaRecoveryCode = {
    createMany: async ({
      data,
    }: {
      data: Row[];
    }): Promise<{ count: number }> => {
      for (const entry of data) {
        this.mfaRecoveryCodes.push({
          id: this.nextId(),
          codeHash: entry.codeHash as string,
          userId: entry.userId as string,
          usedAt: null,
          createdAt: new Date(),
        });
      }
      return { count: data.length };
    },
    findMany: async (args: FindManyArgs): Promise<FakeRecoveryCode[]> => {
      return this.mfaRecoveryCodes.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
    },
    update: async ({
      where,
      data,
    }: {
      where: Row;
      data: Row;
    }): Promise<FakeRecoveryCode> => {
      const code = this.mfaRecoveryCodes.find((row) =>
        matchesWhere(row as Row, where)
      );
      if (!code) {
        throw new Error("FakeDb: recovery code not found");
      }
      applyData(code as Row, data);
      return code;
    },
    deleteMany: async ({
      where,
    }: {
      where: Row;
    }): Promise<{ count: number }> => {
      const before = this.mfaRecoveryCodes.length;
      this.mfaRecoveryCodes = this.mfaRecoveryCodes.filter(
        (row) => !matchesWhere(row as Row, where)
      );
      return { count: before - this.mfaRecoveryCodes.length };
    },
  };

  auditEvent = {
    create: async ({ data }: { data: Row }): Promise<FakeAudit> => {
      const event: FakeAudit = {
        id: this.nextId(),
        userId: (data.userId as string | null) ?? null,
        type: data.type as string,
        outcome: data.outcome as string,
        resourceId: (data.resourceId as string | null) ?? null,
        ip: (data.ip as string | null) ?? null,
        userAgent: (data.userAgent as string | null) ?? null,
        severity: (data.severity as string) ?? "info",
        metadata: data.metadata ?? null,
        createdAt: new Date(),
      };
      this.auditEvents.push(event);
      return event;
    },
    findMany: async (args: FindManyArgs = {}): Promise<FakeAudit[]> => {
      const rows = this.auditEvents.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
  };

  contentChange = {
    create: async ({ data }: { data: Row }): Promise<FakeContentChange> => {
      const change: FakeContentChange = {
        id: this.nextId(),
        userId: data.userId as string,
        entityType: data.entityType as string,
        entityId: data.entityId as string,
        action: data.action as string,
        changes: data.changes ?? null,
        createdAt: new Date(),
      };
      this.contentChanges.push(change);
      return change;
    },
    findMany: async (
      args: FindManyArgs = {}
    ): Promise<FakeContentChange[]> => {
      const rows = this.contentChanges.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
  };

  // --- Lessons, progress, bookmarks (Phase 3) ---

  private moduleWithLessons(row: FakeModule, include?: Row): Row {
    if (!include?.lessons) {
      return row as Row;
    }
    const lessons = this.lessons
      .filter((lesson) => lesson.moduleId === row.id)
      .sort((a, b) => a.order - b.order);
    return { ...row, lessons };
  }

  private lessonWithIncludes(row: FakeLesson, include?: Row): Row {
    const out: Row = { ...row };
    if (include?.module) {
      out.module =
        this.modules.find((courseModule) => courseModule.id === row.moduleId) ??
        null;
    }
    if (include?.problems) {
      out.problems = this.problems
        .filter((problem) => problem.lessonId === row.id)
        .map((problem) => ({
          ...problem,
          testCases: this.testCases
            .filter((testCase) => testCase.problemId === problem.id)
            .sort((a, b) => a.order - b.order),
        }));
    }
    if (include?.quiz) {
      const quiz = this.quizzes.find((item) => item.lessonId === row.id);
      out.quiz = quiz
        ? {
            ...quiz,
            questions: this.quizQuestions
              .filter((question) => question.quizId === quiz.id)
              .sort((a, b) => a.order - b.order),
          }
        : null;
    }
    return out;
  }

  module = {
    findMany: async (args: FindManyArgs = {}): Promise<Row[]> => {
      const rows = this.modules.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      const sorted = pageRows(rows, args);
      return sorted.map((row) => this.moduleWithLessons(row, args.include));
    },
    findUnique: async ({
      where,
      include,
    }: {
      where: Row;
      include?: Row;
    }): Promise<Row | null> => {
      const row = this.modules.find((item) =>
        matchesWhere(item as Row, where)
      );
      return row ? this.moduleWithLessons(row, include) : null;
    },
  };

  lesson = {
    findMany: async (args: FindManyArgs = {}): Promise<Row[]> => {
      const rows = this.lessons.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
    findUnique: async ({
      where,
      include,
    }: {
      where: Row;
      include?: Row;
    }): Promise<Row | null> => {
      const row = this.lessons.find((item) =>
        matchesWhere(item as Row, where)
      );
      return row ? this.lessonWithIncludes(row, include) : null;
    },
  };

  // --- Problems, test cases, submissions (Phase 4) ---

  private problemWithIncludes(row: FakeProblem, include?: Row): Row {
    const out: Row = { ...row };
    if (include?.testCases) {
      out.testCases = this.testCases
        .filter((testCase) => testCase.problemId === row.id)
        .sort((a, b) => a.order - b.order);
    }
    if (include?.lesson) {
      const lesson = this.lessons.find((item) => item.id === row.lessonId);
      out.lesson = lesson
        ? this.lessonWithIncludes(lesson, { module: true })
        : null;
    }
    return out;
  }

  problem = {
    findUnique: async ({
      where,
      include,
    }: {
      where: Row;
      include?: Row;
    }): Promise<Row | null> => {
      const row = this.problems.find((item) =>
        matchesWhere(item as Row, where)
      );
      return row ? this.problemWithIncludes(row, include) : null;
    },
    findMany: async (args: FindManyArgs = {}): Promise<Row[]> => {
      const rows = this.problems.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      const sorted = pageRows(rows, args);
      return sorted.map((row) => this.problemWithIncludes(row, args.include));
    },
  };

  testCase = {
    findMany: async (args: FindManyArgs = {}): Promise<FakeTestCase[]> => {
      const rows = this.testCases.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
  };

  submission = {
    create: async ({ data }: { data: Row }): Promise<FakeSubmission> => {
      const row: FakeSubmission = {
        id: this.nextId(),
        userId: data.userId as string,
        problemId: data.problemId as string,
        code: data.code as string,
        language: data.language as string,
        status: data.status as string,
        output: (data.output as string | null) ?? null,
        error: (data.error as string | null) ?? null,
        runtimeMs: (data.runtimeMs as number | null) ?? null,
        createdAt: new Date(),
      };
      this.submissions.push(row);
      return row;
    },
    findMany: async (args: FindManyArgs = {}): Promise<FakeSubmission[]> => {
      const rows = this.submissions.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
  };

  // --- Quizzes and attempts (Phase 5) ---

  quiz = {
    findUnique: async ({
      where,
      include,
    }: {
      where: Row;
      include?: Row;
    }): Promise<Row | null> => {
      const row = this.quizzes.find((item) =>
        matchesWhere(item as Row, where)
      );
      if (!row) {
        return null;
      }
      const out: Row = { ...row };
      if (include?.questions) {
        out.questions = this.quizQuestions
          .filter((question) => question.quizId === row.id)
          .sort((a, b) => a.order - b.order);
      }
      return out;
    },
    findMany: async (args: FindManyArgs = {}): Promise<Row[]> => {
      const rows = this.quizzes.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
  };

  quizAttempt = {
    create: async ({ data }: { data: Row }): Promise<FakeQuizAttempt> => {
      const provided = data.completedAt as Date | undefined;
      const completedAt =
        provided ??
        new Date(Math.max(Date.now(), this.lastQuizAttemptMs + 1));
      this.lastQuizAttemptMs = Math.max(
        this.lastQuizAttemptMs,
        completedAt.getTime()
      );
      const row: FakeQuizAttempt = {
        id: this.nextId(),
        userId: data.userId as string,
        quizId: data.quizId as string,
        answers: data.answers ?? [],
        score: data.score as number,
        totalQuestions: data.totalQuestions as number,
        completedAt,
      };
      this.quizAttempts.push(row);
      return row;
    },
    findMany: async (
      args: FindManyArgs = {}
    ): Promise<FakeQuizAttempt[]> => {
      const rows = this.quizAttempts.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
  };

  progress = {
    findUnique: async ({
      where,
    }: {
      where: Row;
    }): Promise<FakeProgress | null> => {
      const key = where.userId_lessonId as
        | { userId: string; lessonId: string }
        | undefined;
      if (key) {
        return (
          this.progressRows.find(
            (row) => row.userId === key.userId && row.lessonId === key.lessonId
          ) ?? null
        );
      }
      return (
        this.progressRows.find((row) => matchesWhere(row as Row, where)) ??
        null
      );
    },
    findMany: async (args: FindManyArgs = {}): Promise<FakeProgress[]> => {
      const rows = this.progressRows.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      return pageRows(rows, args);
    },
    create: async ({ data }: { data: Row }): Promise<FakeProgress> => {
      const row: FakeProgress = {
        id: this.nextId(),
        userId: data.userId as string,
        lessonId: data.lessonId as string,
        completedAt: (data.completedAt as Date | undefined) ?? new Date(),
      };
      this.progressRows.push(row);
      return row;
    },
    deleteMany: async ({
      where,
    }: {
      where: Row;
    }): Promise<{ count: number }> => {
      const before = this.progressRows.length;
      this.progressRows = this.progressRows.filter(
        (row) => !matchesWhere(row as Row, where)
      );
      return { count: before - this.progressRows.length };
    },
  };

  bookmark = {
    findUnique: async ({
      where,
    }: {
      where: Row;
    }): Promise<FakeBookmark | null> => {
      const key = where.userId_lessonId as
        | { userId: string; lessonId: string }
        | undefined;
      if (key) {
        return (
          this.bookmarks.find(
            (row) => row.userId === key.userId && row.lessonId === key.lessonId
          ) ?? null
        );
      }
      return (
        this.bookmarks.find((row) => matchesWhere(row as Row, where)) ?? null
      );
    },
    findMany: async (args: FindManyArgs = {}): Promise<Row[]> => {
      const rows = this.bookmarks.filter((row) =>
        matchesWhere(row as Row, args.where ?? {})
      );
      const sorted = pageRows(rows, args);
      return sorted.map((row) => {
        if (!args.include?.lesson) {
          return row as Row;
        }
        const lesson = this.lessons.find((item) => item.id === row.lessonId);
        return {
          ...row,
          lesson: lesson
            ? this.lessonWithIncludes(lesson, { module: true })
            : null,
        };
      });
    },
    create: async ({ data }: { data: Row }): Promise<FakeBookmark> => {
      const row: FakeBookmark = {
        id: this.nextId(),
        userId: data.userId as string,
        lessonId: data.lessonId as string,
        createdAt: (data.createdAt as Date | undefined) ?? new Date(),
      };
      this.bookmarks.push(row);
      return row;
    },
    deleteMany: async ({
      where,
    }: {
      where: Row;
    }): Promise<{ count: number }> => {
      const before = this.bookmarks.length;
      this.bookmarks = this.bookmarks.filter(
        (row) => !matchesWhere(row as Row, where)
      );
      return { count: before - this.bookmarks.length };
    },
  };
}

/**
 * Loads the real curriculum seed data into the fake database, with
 * deterministic ids, so lesson/progress/bookmark tests run against the
 * same content the seed script writes to Postgres.
 */
export function seedFakeCurriculum(db: FakeDb): void {
  for (const courseModule of curriculumModules) {
    const moduleId = `module-${courseModule.slug}`;
    db.modules.push({
      id: moduleId,
      slug: courseModule.slug,
      title: courseModule.title,
      description: courseModule.description,
      order: courseModule.order,
    });
    for (const lessonSeed of courseModule.lessons) {
      const lessonId = `lesson-${lessonSeed.slug}`;
      db.lessons.push({
        id: lessonId,
        slug: lessonSeed.slug,
        moduleId,
        title: lessonSeed.title,
        description: lessonSeed.description,
        order: lessonSeed.order,
        content: lessonSeed.content ?? null,
        durationMinutes: lessonSeed.durationMinutes,
      });
      if (lessonSeed.problem) {
        const problemId = `problem-${lessonSeed.problem.slug}`;
        db.problems.push({
          id: problemId,
          slug: lessonSeed.problem.slug,
          lessonId,
          title: lessonSeed.problem.title,
          description: lessonSeed.problem.description,
          difficulty: lessonSeed.problem.difficulty,
          starterCode: lessonSeed.problem.starterCode,
          language: lessonSeed.problem.language,
          timeLimitMs: lessonSeed.problem.timeLimitMs,
          memoryLimitMb: lessonSeed.problem.memoryLimitMb,
        });
        for (const testCase of lessonSeed.problem.testCases) {
          db.testCases.push({
            id: `testcase-${problemId}-${testCase.order}`,
            problemId,
            input: testCase.input,
            expectedOutput: testCase.expectedOutput,
            isHidden: testCase.isHidden,
            order: testCase.order,
          });
        }
      }
      if (lessonSeed.quiz) {
        const quizId = `quiz-${lessonSeed.slug}`;
        db.quizzes.push({ id: quizId, lessonId });
        for (const question of lessonSeed.quiz) {
          db.quizQuestions.push({
            id: `question-${quizId}-${question.order}`,
            quizId,
            question: question.question,
            options: question.options,
            correctIndex: question.correctIndex,
            explanation: question.explanation,
            order: question.order,
          });
        }
      }
    }
  }
}

export const TEST_META = { ip: "127.0.0.1", userAgent: "vitest" };

export function cookieHeaderFor(token: string): string {
  return `dsa_session=${token}`;
}

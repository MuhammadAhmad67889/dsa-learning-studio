import { logAudit } from "./audit";
import type { LessonsDb } from "./db";
import { NotFoundError } from "./lessons";
import { requireOwnOrRole, type RoleHolder } from "./rbac";

/**
 * Progress: which lessons a user has completed, and the streak derived
 * from it. Everything is computed server-side from the Progress rows —
 * the browser never reports its own progress, and the streak is date
 * maths over completedAt, never a number the client sends.
 */

export interface ModuleProgress {
  moduleSlug: string;
  moduleTitle: string;
  completed: number;
  total: number;
}

export interface RecentCompletion {
  lessonId: string;
  lessonSlug: string;
  lessonTitle: string;
  moduleSlug: string;
  moduleTitle: string;
  completedAt: Date;
}

export interface UserProgress {
  totalLessons: number;
  completedCount: number;
  completedPercentage: number;
  streakDays: number;
  perModule: ModuleProgress[];
  recent: RecentCompletion[];
}

interface ProgressRow {
  id: string;
  userId: string;
  lessonId: string;
  completedAt: Date;
}

/** Counts consecutive days with at least one completion, ending today
 * (or yesterday when today has none yet — the streak is still alive).
 * A gap day breaks the run. Pure, so tests can drive it with dates. */
export function computeStreak(
  completedAtDates: Date[],
  now: Date = new Date()
): number {
  const days = new Set<string>();
  for (const date of completedAtDates) {
    days.add(date.toISOString().slice(0, 10));
  }
  if (days.size === 0) {
    return 0;
  }
  // Walk back from today; if today is empty, the streak can still end
  // yesterday (the user simply has not studied yet today).
  let cursor = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  if (!days.has(cursor.toISOString().slice(0, 10))) {
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
    if (!days.has(cursor.toISOString().slice(0, 10))) {
      return 0;
    }
  }
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  return streak;
}

async function findProgress(
  db: LessonsDb,
  userId: string,
  lessonId: string
): Promise<ProgressRow | null> {
  return (await db.progress.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
  })) as unknown as ProgressRow | null;
}

/**
 * Marks a lesson complete for a user. Idempotent: a second call finds
 * the existing row and returns alreadyCompleted without writing again.
 * `caller` is the signed-in user; `ownerId` is whose progress this is —
 * an admin may act for another account, anyone else only for themselves.
 */
export async function markLessonComplete(
  db: LessonsDb,
  caller: RoleHolder,
  ownerId: string,
  lessonId: string
): Promise<{ alreadyCompleted: boolean; completedAt: Date }> {
  requireOwnOrRole(caller, ownerId, "ADMIN");
  const lesson = await db.lesson.findUnique({ where: { id: lessonId } });
  if (!lesson) {
    throw new NotFoundError("That lesson does not exist.");
  }
  const existing = await findProgress(db, ownerId, lessonId);
  if (existing) {
    return { alreadyCompleted: true, completedAt: existing.completedAt };
  }
  const created = (await db.progress.create({
    data: { userId: ownerId, lessonId },
  })) as unknown as ProgressRow;
  await logAudit(db, {
    userId: caller.id,
    type: "lesson_complete",
    outcome: "success",
    resourceId: lessonId,
    severity: "info",
  });
  return { alreadyCompleted: false, completedAt: created.completedAt };
}

/** Removes a completion. A no-op when the lesson was not completed. */
export async function unmarkLessonComplete(
  db: LessonsDb,
  caller: RoleHolder,
  ownerId: string,
  lessonId: string
): Promise<{ wasCompleted: boolean }> {
  requireOwnOrRole(caller, ownerId, "ADMIN");
  const existing = await findProgress(db, ownerId, lessonId);
  if (!existing) {
    return { wasCompleted: false };
  }
  await db.progress.deleteMany({ where: { userId: ownerId, lessonId } });
  await logAudit(db, {
    userId: caller.id,
    type: "lesson_uncomplete",
    outcome: "success",
    resourceId: lessonId,
    severity: "info",
  });
  return { wasCompleted: true };
}

export async function isLessonComplete(
  db: LessonsDb,
  userId: string,
  lessonId: string
): Promise<boolean> {
  return (await findProgress(db, userId, lessonId)) !== null;
}

/** Per-module counts, overall percentage, streak, and the most recent
 * completions — all derived from the stored Progress rows. */
export async function getUserProgress(
  db: LessonsDb,
  caller: RoleHolder,
  ownerId: string,
  now: Date = new Date()
): Promise<UserProgress> {
  requireOwnOrRole(caller, ownerId, "ADMIN");
  const modules = (await db.module.findMany({
    orderBy: { order: "asc" },
    include: { lessons: { orderBy: { order: "asc" } } },
  })) as unknown as {
    slug: string;
    title: string;
    lessons: { id: string; slug: string; title: string }[];
  }[];
  const rows = (await db.progress.findMany({
    where: { userId: ownerId },
    orderBy: { completedAt: "desc" },
  })) as unknown as ProgressRow[];
  const completedIds = new Set(rows.map((row) => row.lessonId));
  let totalLessons = 0;
  let completedCount = 0;
  const perModule: ModuleProgress[] = modules.map((courseModule) => {
    const completed = courseModule.lessons.filter((lesson) =>
      completedIds.has(lesson.id)
    ).length;
    totalLessons += courseModule.lessons.length;
    completedCount += completed;
    return {
      moduleSlug: courseModule.slug,
      moduleTitle: courseModule.title,
      completed,
      total: courseModule.lessons.length,
    };
  });
  const lessonById = new Map<
    string,
    { slug: string; title: string; moduleSlug: string; moduleTitle: string }
  >();
  for (const courseModule of modules) {
    for (const lesson of courseModule.lessons) {
      lessonById.set(lesson.id, {
        slug: lesson.slug,
        title: lesson.title,
        moduleSlug: courseModule.slug,
        moduleTitle: courseModule.title,
      });
    }
  }
  const recent: RecentCompletion[] = rows.slice(0, 10).map((row) => {
    const lesson = lessonById.get(row.lessonId);
    return {
      lessonId: row.lessonId,
      lessonSlug: lesson?.slug ?? "",
      lessonTitle: lesson?.title ?? "Unknown lesson",
      moduleSlug: lesson?.moduleSlug ?? "",
      moduleTitle: lesson?.moduleTitle ?? "",
      completedAt: row.completedAt,
    };
  });
  return {
    totalLessons,
    completedCount,
    completedPercentage:
      totalLessons === 0
        ? 0
        : Math.round((completedCount / totalLessons) * 100),
    streakDays: computeStreak(
      rows.map((row) => row.completedAt),
      now
    ),
    perModule,
    recent,
  };
}

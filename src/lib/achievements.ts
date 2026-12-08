import type { AchievementsDb } from "./db";
import { computeStreak } from "./progress";

/**
 * Achievements: computed server-side on every read, from the real
 * Progress, QuizAttempt and Submission rows. Nothing is ever stored
 * from client input, so a browser cannot award itself one — recompute
 * on read is the honest check, and it means a new completion shows up
 * immediately.
 *
 * Each definition carries a pure `check` rule plus two helpers:
 * `earnedAt` finds the date the condition first held (the row that
 * completed it), and `progressText` says how close the user is.
 */

export interface AchievementData {
  /** Completed lesson ids, and their completion dates. */
  completedLessonIds: string[];
  completionDates: Date[];
  totalLessons: number;
  /** Distinct quiz ids where the user scored a perfect 5 out of 5. */
  perfectQuizIds: string[];
  /** Perfect attempts in time order, for the earned date. */
  perfectAttempts: { quizId: string; completedAt: Date }[];
  acceptedSubmissionCount: number;
  /** Earliest accepted submission, for the earned date. */
  firstAcceptedAt: Date | null;
  /** Tenth accepted submission, for the earned date. */
  tenthAcceptedAt: Date | null;
  streakDays: number;
  /** First date the progress streak reached a length, keyed by length. */
  streakReachedAt: Map<number, Date>;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  check: (data: AchievementData) => boolean;
  earnedAt: (data: AchievementData) => Date | null;
  progressText: (data: AchievementData) => string;
}

export interface AchievementState {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  /** ISO date string, or null while locked. */
  earnedAt: string | null;
  progressText: string;
}

export interface UserAchievements {
  achievements: AchievementState[];
  earnedCount: number;
  totalCount: number;
}

/** The date of the Nth completion (1-based), or null when fewer exist. */
function nthCompletionDate(data: AchievementData, n: number): Date | null {
  const sorted = data.completionDates.slice().sort((a, b) => a.getTime() - b.getTime());
  return sorted.length >= n ? sorted[n - 1] : null;
}

function lessonsProgressText(data: AchievementData, target: number): string {
  const count = Math.min(data.completedLessonIds.length, target);
  return `${count} of ${target} ${target === 1 ? "lesson" : "lessons"}`;
}

function lessonCountDefinition(
  id: string,
  title: string,
  description: string,
  target: number
): AchievementDefinition {
  return {
    id,
    title,
    description,
    check: (data) => data.completedLessonIds.length >= target,
    earnedAt: (data) => nthCompletionDate(data, target),
    progressText: (data) => lessonsProgressText(data, target),
  };
}

export const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] = [
  lessonCountDefinition(
    "first-steps",
    "First Steps",
    "Complete your first lesson.",
    1
  ),
  lessonCountDefinition(
    "getting-warm",
    "Getting Warm",
    "Complete 5 lessons.",
    5
  ),
  lessonCountDefinition(
    "halfway-there",
    "Halfway There",
    "Complete 12 lessons — half the course.",
    12
  ),
  {
    id: "completionist",
    title: "Completionist",
    description: "Complete all 24 lessons.",
    check: (data) =>
      data.totalLessons > 0 &&
      data.completedLessonIds.length >= data.totalLessons,
    earnedAt: (data) => nthCompletionDate(data, data.totalLessons),
    progressText: (data) =>
      `${Math.min(data.completedLessonIds.length, data.totalLessons)} of ${data.totalLessons} lessons`,
  },
  {
    id: "quiz-whiz",
    title: "Quiz Whiz",
    description: "Score a perfect 5 out of 5 on any quiz.",
    check: (data) => data.perfectQuizIds.length >= 1,
    earnedAt: (data) =>
      data.perfectAttempts.length > 0
        ? data.perfectAttempts[0].completedAt
        : null,
    progressText: (data) =>
      data.perfectQuizIds.length >= 1
        ? "Perfect score on 1 quiz"
        : "No perfect quiz yet",
  },
  {
    id: "perfect-ten",
    title: "Perfect Ten",
    description: "Score a perfect 5 out of 5 on 5 different quizzes.",
    check: (data) => data.perfectQuizIds.length >= 5,
    earnedAt: (data) => {
      // Walk the perfect attempts in time order; the date the fifth
      // distinct quiz appears is the date the achievement was earned.
      const seen = new Set<string>();
      for (const attempt of data.perfectAttempts) {
        seen.add(attempt.quizId);
        if (seen.size >= 5) {
          return attempt.completedAt;
        }
      }
      return null;
    },
    progressText: (data) =>
      `${Math.min(data.perfectQuizIds.length, 5)} of 5 perfect quizzes`,
  },
  {
    id: "problem-solver",
    title: "Problem Solver",
    description: "Solve your first coding problem.",
    check: (data) => data.acceptedSubmissionCount >= 1,
    earnedAt: (data) => data.firstAcceptedAt,
    progressText: (data) =>
      data.acceptedSubmissionCount >= 1
        ? "1 accepted submission"
        : "0 of 1 accepted submissions",
  },
  {
    id: "tenacious",
    title: "Tenacious",
    description: "Solve 10 coding problems.",
    check: (data) => data.acceptedSubmissionCount >= 10,
    earnedAt: (data) => data.tenthAcceptedAt,
    progressText: (data) =>
      `${Math.min(data.acceptedSubmissionCount, 10)} of 10 accepted submissions`,
  },
  {
    id: "streak-3",
    title: "3-Day Streak",
    description: "Complete a lesson on 3 days in a row.",
    check: (data) => data.streakDays >= 3,
    earnedAt: (data) => data.streakReachedAt.get(3) ?? null,
    progressText: (data) =>
      data.streakDays >= 3
        ? `Streak of ${data.streakDays} days`
        : `Streak of ${data.streakDays} days (need 3)`,
  },
  {
    id: "streak-7",
    title: "7-Day Streak",
    description: "Complete a lesson on 7 days in a row.",
    check: (data) => data.streakDays >= 7,
    earnedAt: (data) => data.streakReachedAt.get(7) ?? null,
    progressText: (data) =>
      data.streakDays >= 7
        ? `Streak of ${data.streakDays} days`
        : `Streak of ${data.streakDays} days (need 7)`,
  },
];

/**
 * For each streak length, the first date the run of consecutive study
 * days reached it. Walks the completion days in time order, counting
 * the current run; a gap day resets it.
 */
function firstDatesStreakReached(
  completionDates: Date[],
  targets: number[]
): Map<number, Date> {
  const reached = new Map<number, Date>();
  const firstOnDay = new Map<string, Date>();
  for (const date of completionDates) {
    const day = date.toISOString().slice(0, 10);
    const existing = firstOnDay.get(day);
    if (!existing || date.getTime() < existing.getTime()) {
      firstOnDay.set(day, date);
    }
  }
  const days = [...firstOnDay.keys()].sort();
  let run = 0;
  let previousDay: string | null = null;
  for (const day of days) {
    if (previousDay) {
      const previous = new Date(`${previousDay}T00:00:00.000Z`).getTime();
      const current = new Date(`${day}T00:00:00.000Z`).getTime();
      run =
        current - previous === 24 * 60 * 60 * 1000 ? run + 1 : 1;
    } else {
      run = 1;
    }
    for (const target of targets) {
      if (run >= target && !reached.has(target)) {
        reached.set(target, firstOnDay.get(day) as Date);
      }
    }
    previousDay = day;
  }
  return reached;
}

interface ProgressRow {
  lessonId: string;
  completedAt: Date;
}

interface AttemptRow {
  quizId: string;
  score: number;
  totalQuestions: number;
  completedAt: Date;
}

interface SubmissionRow {
  status: string;
  createdAt: Date;
}

/** Gathers the raw rows and derives every achievement state from them. */
export async function getUserAchievements(
  db: AchievementsDb,
  userId: string,
  now: Date = new Date()
): Promise<UserAchievements> {
  const [progressRows, attemptRows, submissionRows, lessons] =
    await Promise.all([
      db.progress.findMany({ where: { userId } }) as Promise<
        unknown
      > as Promise<ProgressRow[]>,
      db.quizAttempt.findMany({ where: { userId } }) as Promise<
        unknown
      > as Promise<AttemptRow[]>,
      db.submission.findMany({
        where: { userId, status: "ACCEPTED" },
      }) as Promise<unknown> as Promise<SubmissionRow[]>,
      db.lesson.findMany({}) as Promise<unknown> as Promise<
        { id: string }[]
      >,
    ]);
  const completionDates = progressRows.map((row) => row.completedAt);
  const perfectAttempts = attemptRows
    .filter((row) => row.score === 5 && row.totalQuestions === 5)
    .sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime());
  const acceptedSorted = submissionRows
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const data: AchievementData = {
    completedLessonIds: progressRows.map((row) => row.lessonId),
    completionDates,
    totalLessons: lessons.length,
    perfectQuizIds: [...new Set(perfectAttempts.map((row) => row.quizId))],
    perfectAttempts,
    acceptedSubmissionCount: submissionRows.length,
    firstAcceptedAt:
      acceptedSorted.length > 0 ? acceptedSorted[0].createdAt : null,
    tenthAcceptedAt:
      acceptedSorted.length >= 10 ? acceptedSorted[9].createdAt : null,
    streakDays: computeStreak(completionDates, now),
    streakReachedAt: firstDatesStreakReached(completionDates, [3, 7]),
  };
  const achievements: AchievementState[] = ACHIEVEMENT_DEFINITIONS.map(
    (definition) => {
      const earned = definition.check(data);
      const earnedAt = earned ? definition.earnedAt(data) : null;
      return {
        id: definition.id,
        title: definition.title,
        description: definition.description,
        earned,
        earnedAt: earnedAt ? earnedAt.toISOString() : null,
        progressText: definition.progressText(data),
      };
    }
  );
  return {
    achievements,
    earnedCount: achievements.filter((item) => item.earned).length,
    totalCount: achievements.length,
  };
}

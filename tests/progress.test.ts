import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../src/lib/rbac";
import {
  computeStreak,
  getUserProgress,
  markLessonComplete,
  unmarkLessonComplete,
} from "../src/lib/progress";
import { FakeDb, seedFakeCurriculum } from "./fake-db";

const ALICE = { id: "alice", role: "STUDENT" };
const BOB = { id: "bob", role: "STUDENT" };
const NOW = new Date("2026-12-07T12:00:00Z");

function dayOffset(daysAgo: number): Date {
  return new Date(NOW.getTime() - daysAgo * 24 * 60 * 60 * 1000);
}

describe("computeStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(
      computeStreak([dayOffset(0), dayOffset(1), dayOffset(2)], NOW)
    ).toBe(3);
  });

  it("keeps the streak alive when today is empty but yesterday is not", () => {
    expect(computeStreak([dayOffset(1), dayOffset(2)], NOW)).toBe(2);
  });

  it("stops at a gap day", () => {
    expect(
      computeStreak([dayOffset(0), dayOffset(1), dayOffset(3)], NOW)
    ).toBe(2);
  });

  it("is zero when the last completion was two or more days ago", () => {
    expect(computeStreak([dayOffset(2)], NOW)).toBe(0);
    expect(computeStreak([], NOW)).toBe(0);
  });

  it("counts multiple completions on one day as one day", () => {
    expect(
      computeStreak(
        [dayOffset(0), dayOffset(0), dayOffset(1), dayOffset(1)],
        NOW
      )
    ).toBe(2);
  });
});

describe("markLessonComplete", () => {
  function seededDb(): FakeDb {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    return db;
  }

  it("marks a lesson complete and is idempotent on a second call", async () => {
    const db = seededDb();
    const lessonsDb = db.asLessonsDb();
    const first = await markLessonComplete(
      lessonsDb,
      ALICE,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    expect(first.alreadyCompleted).toBe(false);
    const second = await markLessonComplete(
      lessonsDb,
      ALICE,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    expect(second.alreadyCompleted).toBe(true);
    expect(db.progressRows).toHaveLength(1);
    expect(db.auditEvents).toHaveLength(1);
    expect(db.auditEvents[0].type).toBe("lesson_complete");
  });

  it("refuses an unknown lesson", async () => {
    const db = seededDb();
    await expect(
      markLessonComplete(db.asLessonsDb(), ALICE, ALICE.id, "lesson-nope")
    ).rejects.toMatchObject({ status: 404 });
  });

  it("refuses when one user marks a lesson for another user", async () => {
    const db = seededDb();
    await expect(
      markLessonComplete(
        db.asLessonsDb(),
        BOB,
        ALICE.id,
        "lesson-arrays-the-basics"
      )
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.progressRows).toHaveLength(0);
  });

  it("unmarks a completion, and unmarking twice is a no-op", async () => {
    const db = seededDb();
    const lessonsDb = db.asLessonsDb();
    await markLessonComplete(
      lessonsDb,
      ALICE,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    const first = await unmarkLessonComplete(
      lessonsDb,
      ALICE,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    expect(first.wasCompleted).toBe(true);
    expect(db.progressRows).toHaveLength(0);
    const second = await unmarkLessonComplete(
      lessonsDb,
      ALICE,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    expect(second.wasCompleted).toBe(false);
  });

  it("reports per-module counts, percentage, streak, and recent work", async () => {
    const db = seededDb();
    const lessonsDb = db.asLessonsDb();
    // Three completions: today, yesterday, and three days ago (a gap).
    await db.progress.create({
      data: {
        userId: ALICE.id,
        lessonId: "lesson-arrays-the-basics",
        completedAt: dayOffset(0),
      },
    });
    await db.progress.create({
      data: {
        userId: ALICE.id,
        lessonId: "lesson-two-pointers",
        completedAt: dayOffset(1),
      },
    });
    await db.progress.create({
      data: {
        userId: ALICE.id,
        lessonId: "lesson-sliding-window",
        completedAt: dayOffset(3),
      },
    });
    const progress = await getUserProgress(lessonsDb, ALICE, ALICE.id, NOW);
    expect(progress.totalLessons).toBe(24);
    expect(progress.completedCount).toBe(3);
    expect(progress.completedPercentage).toBe(13);
    expect(progress.streakDays).toBe(2);
    expect(progress.perModule[0]).toEqual({
      moduleSlug: "arrays-and-strings",
      moduleTitle: "Arrays & Strings",
      completed: 3,
      total: 3,
    });
    expect(progress.perModule[1].completed).toBe(0);
    expect(progress.recent).toHaveLength(3);
    expect(progress.recent[0].lessonSlug).toBe("arrays-the-basics");
    expect(progress.recent[0].moduleSlug).toBe("arrays-and-strings");
  });

  it("reports zero progress for a user with no completions", async () => {
    const db = seededDb();
    const progress = await getUserProgress(
      db.asLessonsDb(),
      ALICE,
      ALICE.id,
      NOW
    );
    expect(progress.completedCount).toBe(0);
    expect(progress.completedPercentage).toBe(0);
    expect(progress.streakDays).toBe(0);
    expect(progress.recent).toHaveLength(0);
  });
});

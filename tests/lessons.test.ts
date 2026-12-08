import { describe, expect, it } from "vitest";
import { countLessons, modules } from "../prisma/seed-data/curriculum";
import {
  getLessonBySlug,
  getModules,
  getModuleBySlug,
  getNextLesson,
  getPrevLesson,
  listLessonsWithProgress,
  parseLessonContent,
} from "../src/lib/lessons";
import { FakeDb, seedFakeCurriculum } from "./fake-db";

const VISUALIZATION_KINDS = new Set([
  "array",
  "linked-list",
  "stack",
  "queue",
  "tree",
  "graph",
  "sorting",
  "hash",
  "dp",
]);

describe("curriculum content (Phase 3)", () => {
  it("has 8 modules and 24 lessons, slugs and titles unchanged", () => {
    expect(modules).toHaveLength(8);
    expect(countLessons(modules)).toBe(24);
    const slugs = modules.flatMap((courseModule) =>
      courseModule.lessons.map((lesson) => lesson.slug)
    );
    expect(new Set(slugs).size).toBe(24);
  });

  it("gives every lesson 4-6 explanation steps with real paragraphs", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        const content = parseLessonContent(lesson.content);
        expect(
          content.steps.length,
          `${lesson.slug} steps`
        ).toBeGreaterThanOrEqual(4);
        expect(content.steps.length).toBeLessThanOrEqual(6);
        for (const step of content.steps) {
          expect(step.title.length).toBeGreaterThan(0);
          expect(step.paragraphs.length).toBeGreaterThanOrEqual(2);
          for (const paragraph of step.paragraphs) {
            expect(paragraph.length).toBeGreaterThan(40);
            expect(paragraph.toLowerCase()).not.toContain("lorem");
            expect(paragraph.toLowerCase()).not.toContain("coming soon");
          }
        }
      }
    }
  });

  it("gives every lesson a known visualization kind", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        const content = parseLessonContent(lesson.content);
        expect(content.visualization).not.toBeNull();
        expect(VISUALIZATION_KINDS.has(content.visualization!.kind)).toBe(true);
      }
    }
  });

  it("gives every lesson a real problem with visible and hidden tests", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        expect(lesson.problem, `${lesson.slug} problem`).toBeDefined();
        const problem = lesson.problem!;
        expect(problem.title.length).toBeGreaterThan(0);
        expect(problem.description.length).toBeGreaterThan(40);
        expect(problem.starterCode.length).toBeGreaterThan(0);
        expect(problem.testCases.length).toBeGreaterThanOrEqual(3);
        const visible = problem.testCases.filter((t) => !t.isHidden);
        const hidden = problem.testCases.filter((t) => t.isHidden);
        expect(visible.length).toBeGreaterThanOrEqual(2);
        expect(hidden.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("gives every lesson a 5-question quiz with a valid correct index", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        expect(lesson.quiz, `${lesson.slug} quiz`).toHaveLength(5);
        for (const [index, question] of lesson.quiz!.entries()) {
          expect(question.question.length).toBeGreaterThan(0);
          expect(question.options).toHaveLength(4);
          expect(question.correctIndex).toBeGreaterThanOrEqual(0);
          expect(question.correctIndex).toBeLessThanOrEqual(3);
          expect(question.explanation.length).toBeGreaterThan(0);
          expect(question.order).toBe(index + 1);
        }
      }
    }
  });
});

describe("lesson service", () => {
  function seededDb(): FakeDb {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    return db;
  }

  it("lists modules in order with their lessons in order", async () => {
    const db = seededDb();
    const found = await getModules(db.asLessonsDb());
    expect(found).toHaveLength(8);
    expect(found[0].slug).toBe("arrays-and-strings");
    expect(found[0].lessons.map((lesson) => lesson.slug)).toEqual([
      "arrays-the-basics",
      "two-pointers",
      "sliding-window",
    ]);
    expect(found[7].slug).toBe("dynamic-programming");
  });

  it("finds a module by slug and returns null for an unknown slug", async () => {
    const db = seededDb();
    const found = await getModuleBySlug(db.asLessonsDb(), "trees");
    expect(found?.title).toBe("Trees");
    expect(found?.lessons).toHaveLength(3);
    expect(await getModuleBySlug(db.asLessonsDb(), "nope")).toBeNull();
  });

  it("finds a lesson by module and lesson slug, with problem and quiz", async () => {
    const db = seededDb();
    const row = await getLessonBySlug(
      db.asLessonsDb(),
      "arrays-and-strings",
      "arrays-the-basics"
    );
    expect(row.title).toBe("Arrays: The Basics");
    expect(row.problems).toHaveLength(1);
    expect(row.problems![0].testCases).toHaveLength(5);
    expect(row.quiz?.questions).toHaveLength(5);
  });

  it("rejects a lesson that belongs to a different module", async () => {
    const db = seededDb();
    await expect(
      getLessonBySlug(db.asLessonsDb(), "trees", "arrays-the-basics")
    ).rejects.toMatchObject({ status: 404 });
  });

  it("walks next/prev within a module and across modules", async () => {
    const db = seededDb();
    const lessonsDb = db.asLessonsDb();
    const next = await getNextLesson(
      lessonsDb,
      "arrays-and-strings",
      "sliding-window"
    );
    expect(next).toEqual({
      moduleSlug: "linked-lists",
      lessonSlug: "singly-linked-lists",
      title: "Singly Linked Lists",
    });
    const prev = await getPrevLesson(
      lessonsDb,
      "linked-lists",
      "singly-linked-lists"
    );
    expect(prev).toEqual({
      moduleSlug: "arrays-and-strings",
      lessonSlug: "sliding-window",
      title: "Sliding Window",
    });
    expect(
      await getPrevLesson(lessonsDb, "arrays-and-strings", "arrays-the-basics")
    ).toBeNull();
    expect(
      await getNextLesson(
        lessonsDb,
        "dynamic-programming",
        "dp-on-strings-and-grids"
      )
    ).toBeNull();
  });

  it("flags completion and bookmarks per user, and neither for a guest", async () => {
    const db = seededDb();
    const userId = "user-1";
    await db.progress.create({
      data: { userId, lessonId: "lesson-arrays-the-basics" },
    });
    await db.bookmark.create({
      data: { userId, lessonId: "lesson-two-pointers" },
    });
    const flagged = await listLessonsWithProgress(db.asLessonsDb(), userId);
    const firstModule = flagged[0];
    expect(firstModule.lessons[0].completed).toBe(true);
    expect(firstModule.lessons[0].bookmarked).toBe(false);
    expect(firstModule.lessons[1].completed).toBe(false);
    expect(firstModule.lessons[1].bookmarked).toBe(true);
    expect(firstModule.completedCount).toBe(1);

    const guest = await listLessonsWithProgress(db.asLessonsDb(), null);
    expect(
      guest.flatMap((courseModule) => courseModule.lessons)
    ).toHaveLength(24);
    for (const courseModule of guest) {
      for (const lesson of courseModule.lessons) {
        expect(lesson.completed).toBe(false);
        expect(lesson.bookmarked).toBe(false);
      }
    }
  });
});

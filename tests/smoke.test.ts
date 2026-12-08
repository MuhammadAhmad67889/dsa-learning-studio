import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { countLessons, findLesson, modules } from "../prisma/seed-data/curriculum";

// Phase 0 smoke test. Everything here runs without a live database:
// the curriculum is plain data, and constructing a Prisma client does not
// open a connection until a query runs.

describe("curriculum seed data", () => {
  it("has 8 modules and 24 lessons", () => {
    expect(modules).toHaveLength(8);
    expect(countLessons(modules)).toBe(24);
  });

  it("has unique module and lesson slugs", () => {
    const moduleSlugs = modules.map((courseModule) => courseModule.slug);
    expect(new Set(moduleSlugs).size).toBe(moduleSlugs.length);

    const lessonSlugs = modules.flatMap((courseModule) =>
      courseModule.lessons.map((lesson) => lesson.slug)
    );
    expect(new Set(lessonSlugs).size).toBe(lessonSlugs.length);
  });

  it("has full content, a problem, and a 5-question quiz for lesson 1", () => {
    const found = findLesson(modules, "arrays-the-basics");
    expect(found).not.toBeNull();

    const { lesson } = found!;
    expect(lesson.content).toBeDefined();
    expect(lesson.problem).toBeDefined();
    expect(lesson.problem!.testCases).toHaveLength(5);
    expect(lesson.quiz).toHaveLength(5);
  });

  it("gives every lesson a real title and a duration", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        expect(lesson.title.length).toBeGreaterThan(0);
        expect(lesson.description.length).toBeGreaterThan(0);
        expect(lesson.durationMinutes).toBeGreaterThan(0);
      }
    }
  });
});

describe("prisma schema", () => {
  it("declares every model from the spec", () => {
    const schema = readFileSync(
      join(process.cwd(), "prisma", "schema.prisma"),
      "utf8"
    );
    const expectedModels = [
      "User",
      "Session",
      "PasswordResetToken",
      "EmailVerificationCode",
      "MfaRecoveryCode",
      "AuditEvent",
      "Module",
      "Lesson",
      "Problem",
      "TestCase",
      "Submission",
      "Quiz",
      "QuizQuestion",
      "QuizAttempt",
      "Progress",
      "Bookmark",
      "ContentChange",
    ];
    for (const model of expectedModels) {
      expect(schema).toContain(`model ${model} {`);
    }
    expect(schema).toContain("enum Role");
    expect(schema).toContain("enum SubmissionStatus");
  });

  it("builds a client without touching the database", async () => {
    const prisma = new PrismaClient();
    expect(typeof prisma.$disconnect).toBe("function");
    await prisma.$disconnect();
  });
});

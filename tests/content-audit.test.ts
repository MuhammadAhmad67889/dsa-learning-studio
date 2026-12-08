import { describe, expect, it } from "vitest";
import {
  countLessons,
  modules,
} from "../prisma/seed-data/curriculum";

// Content audit: every number the site promises (8 modules, 24 lessons,
// one problem and one 5-question quiz per lesson) is asserted here
// against the real seed data, so a bad edit fails CI instead of
// shipping a lesson with missing steps, a problem with no hidden
// tests, or a quiz with the wrong number of questions.

function lessonSteps(lesson: {
  content?: unknown;
}): { title: string; paragraphs: string[] }[] {
  if (typeof lesson.content !== "object" || lesson.content === null) {
    return [];
  }
  const steps = (lesson.content as { steps?: unknown }).steps;
  if (!Array.isArray(steps)) {
    return [];
  }
  return steps as { title: string; paragraphs: string[] }[];
}

describe("content audit: modules and lessons", () => {
  it("has 8 modules and 24 lessons in order", () => {
    expect(modules).toHaveLength(8);
    expect(countLessons(modules)).toBe(24);
    expect(modules.map((courseModule) => courseModule.order)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    for (const courseModule of modules) {
      expect(courseModule.lessons).toHaveLength(3);
      expect(courseModule.lessons.map((lesson) => lesson.order)).toEqual([
        1, 2, 3,
      ]);
    }
  });

  it("gives every lesson at least 4 explanation steps with real text", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        const steps = lessonSteps(lesson);
        expect(steps.length).toBeGreaterThanOrEqual(4);
        for (const step of steps) {
          expect(step.title.trim().length).toBeGreaterThan(0);
          expect(step.paragraphs.length).toBeGreaterThanOrEqual(1);
          for (const paragraph of step.paragraphs) {
            expect(paragraph.trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("gives every lesson a non-empty title, description and duration", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        expect(lesson.title.trim().length).toBeGreaterThan(0);
        expect(lesson.description.trim().length).toBeGreaterThan(0);
        expect(lesson.durationMinutes).toBeGreaterThan(0);
      }
    }
  });
});

describe("content audit: problems", () => {
  it("has one problem per lesson, 24 in total, with unique slugs", () => {
    const problems = modules.flatMap((courseModule) =>
      courseModule.lessons.map((lesson) => lesson.problem)
    );
    expect(problems).toHaveLength(24);
    for (const problem of problems) {
      expect(problem).toBeDefined();
    }
    const slugs = problems.map((problem) => problem!.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("gives every problem at least 2 visible and 1 hidden test case", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        const problem = lesson.problem!;
        const visible = problem.testCases.filter((testCase) => !testCase.isHidden);
        const hidden = problem.testCases.filter((testCase) => testCase.isHidden);
        expect(visible.length).toBeGreaterThanOrEqual(2);
        expect(hidden.length).toBeGreaterThanOrEqual(1);
        const orders = problem.testCases.map((testCase) => testCase.order);
        expect(new Set(orders).size).toBe(orders.length);
        for (const testCase of problem.testCases) {
          expect(testCase.input.trim().length).toBeGreaterThan(0);
          expect(testCase.expectedOutput.trim().length).toBeGreaterThan(0);
        }
        expect(["easy", "medium", "hard"]).toContain(problem.difficulty);
        expect(problem.starterCode.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("has 120 test cases in total: 72 visible, 48 hidden", () => {
    const testCases = modules.flatMap((courseModule) =>
      courseModule.lessons.flatMap(
        (lesson) => lesson.problem!.testCases
      )
    );
    expect(testCases).toHaveLength(120);
    expect(testCases.filter((testCase) => !testCase.isHidden)).toHaveLength(
      72
    );
    expect(testCases.filter((testCase) => testCase.isHidden)).toHaveLength(
      48
    );
  });
});

describe("content audit: quizzes", () => {
  it("has one quiz per lesson, 24 in total, 120 questions", () => {
    const quizzes = modules.flatMap((courseModule) =>
      courseModule.lessons.map((lesson) => lesson.quiz)
    );
    expect(quizzes).toHaveLength(24);
    const questions = quizzes.flatMap((quiz) => quiz!);
    expect(questions).toHaveLength(120);
  });

  it("gives every quiz exactly 5 questions with exactly 4 options each", () => {
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        const quiz = lesson.quiz!;
        expect(quiz).toHaveLength(5);
        const orders = quiz.map((question) => question.order);
        expect(new Set(orders).size).toBe(orders.length);
        for (const question of quiz) {
          expect(question.question.trim().length).toBeGreaterThan(0);
          expect(question.options).toHaveLength(4);
          for (const option of question.options) {
            expect(option.trim().length).toBeGreaterThan(0);
          }
          expect(question.correctIndex).toBeGreaterThanOrEqual(0);
          expect(question.correctIndex).toBeLessThan(4);
          expect(question.explanation.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});

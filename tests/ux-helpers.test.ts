// UX helper tests: theme resolution, curriculum filtering and
// continue-target selection, practice filtering, and the static
// database-down fallback shapes. All pure, no database needed.

import { describe, expect, it } from "vitest";
import {
  filterModules,
  filterPracticeProblems,
  findContinueTarget,
  moduleState,
} from "../src/lib/curriculum-view";
import {
  lessonProblemDifficulty,
  staticLessonDetail,
  staticModules,
  staticPracticeProblems,
  staticProblemDetail,
} from "../src/lib/curriculum-static";
import { nextTheme, resolveTheme } from "../src/lib/theme";

describe("theme resolution", () => {
  it("prefers the saved choice over the system preference", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("falls back to the system preference", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
    expect(resolveTheme("sepia", true)).toBe("dark");
  });

  it("toggles between light and dark", () => {
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("light");
  });
});

describe("curriculum view helpers", () => {
  it("classifies module state from real counts", () => {
    expect(moduleState(0, 3)).toBe("not-started");
    expect(moduleState(1, 3)).toBe("in-progress");
    expect(moduleState(3, 3)).toBe("completed");
    expect(moduleState(0, 0)).toBe("not-started");
  });

  it("finds the exact next incomplete lesson", () => {
    const modules = staticModules();
    modules[0].lessons[0].completed = true;
    modules[0].lessons[1].completed = true;
    const target = findContinueTarget(modules);
    expect(target?.lessonSlug).toBe(modules[0].lessons[2].slug);
    expect(target?.moduleSlug).toBe(modules[0].slug);
  });

  it("returns null when every lesson is complete", () => {
    const modules = staticModules();
    for (const courseModule of modules) {
      for (const lesson of courseModule.lessons) {
        lesson.completed = true;
      }
    }
    expect(findContinueTarget(modules)).toBeNull();
  });

  it("filters by search text across modules and lessons", () => {
    const modules = staticModules();
    const byLesson = filterModules(modules, "binary search", "all");
    expect(
      byLesson.some((courseModule) =>
        courseModule.lessons.some((lesson) => lesson.slug === "binary-search")
      )
    ).toBe(true);
    const byModule = filterModules(modules, "hashing", "all");
    expect(byModule).toHaveLength(1);
    expect(byModule[0].lessons).toHaveLength(3);
    expect(filterModules(modules, "no such topic xyz", "all")).toHaveLength(0);
  });

  it("filters by lesson state without inventing progress", () => {
    const modules = staticModules();
    modules[0].lessons[0].completed = true;
    modules[0].lessons[1].bookmarked = true;
    const completed = filterModules(modules, "", "completed");
    expect(completed).toHaveLength(1);
    expect(completed[0].lessons).toHaveLength(1);
    const bookmarked = filterModules(modules, "", "bookmarked");
    expect(bookmarked[0].lessons[0].slug).toBe(modules[0].lessons[1].slug);
  });

  it("reads problem difficulty from curriculum metadata", () => {
    expect(lessonProblemDifficulty("arrays-the-basics")).toBe("easy");
    expect(lessonProblemDifficulty("no-such-lesson")).toBeNull();
  });
});

describe("static fallback content", () => {
  it("has the full 8-module, 24-lesson outline with no progress", () => {
    const modules = staticModules();
    expect(modules).toHaveLength(8);
    expect(
      modules.reduce((total, courseModule) => total + courseModule.totalCount, 0)
    ).toBe(24);
    expect(
      modules.every((courseModule) => courseModule.completedCount === 0)
    ).toBe(true);
  });

  it("builds a lesson detail with steps, problem, and neighbours", () => {
    const detail = staticLessonDetail("arrays-and-strings", "arrays-the-basics");
    expect(detail).not.toBeNull();
    expect(detail!.steps.length).toBeGreaterThan(0);
    expect(detail!.problem?.slug).toBe("reverse-an-array");
    expect(detail!.quizQuestionCount).toBe(5);
    expect(detail!.prevLesson).toBeNull();
    expect(detail!.nextLesson?.lessonSlug).toBe("two-pointers");
    expect(detail!.completed).toBe(false);
  });

  it("returns null for unknown lessons and problems", () => {
    expect(staticLessonDetail("arrays-and-strings", "nope")).toBeNull();
    expect(staticProblemDetail("nope")).toBeNull();
  });

  it("builds a problem detail with visible cases only", () => {
    const problem = staticProblemDetail("reverse-an-array");
    expect(problem).not.toBeNull();
    expect(problem!.visibleTestCases.length).toBeGreaterThan(0);
    expect(problem!.module.slug).toBe("arrays-and-strings");
  });
});

describe("practice filtering", () => {
  it("lists all 24 problems", () => {
    expect(staticPracticeProblems()).toHaveLength(24);
  });

  it("filters by difficulty, topic, and search", () => {
    const problems = staticPracticeProblems();
    const easy = filterPracticeProblems(problems, "", "easy", "all");
    expect(easy.length).toBeGreaterThan(0);
    expect(easy.every((problem) => problem.difficulty === "easy")).toBe(true);

    const trees = filterPracticeProblems(problems, "", "all", "trees");
    expect(trees).toHaveLength(3);
    expect(trees.every((problem) => problem.moduleSlug === "trees")).toBe(true);

    const searched = filterPracticeProblems(problems, "two sum", "all", "all");
    expect(searched.length).toBeGreaterThan(0);
    expect(
      filterPracticeProblems(problems, "no such problem xyz", "all", "all")
    ).toHaveLength(0);
  });
});

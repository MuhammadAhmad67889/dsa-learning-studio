import type { ModuleSummaryWithProgress } from "./lessons";

/**
 * Pure view helpers for the curriculum and practice pages. This file
 * is imported by client components, so it must never import the seed
 * curriculum — that data includes quiz answers. The static fallback
 * built from the seed lives in curriculum-static.ts, server-only.
 */

export type ModuleState = "completed" | "in-progress" | "not-started";

export function moduleState(
  completedCount: number,
  totalCount: number
): ModuleState {
  if (totalCount > 0 && completedCount >= totalCount) {
    return "completed";
  }
  if (completedCount > 0) {
    return "in-progress";
  }
  return "not-started";
}

export function moduleStateLabel(state: ModuleState): string {
  if (state === "completed") {
    return "Completed";
  }
  if (state === "in-progress") {
    return "In progress";
  }
  return "Not started";
}

export interface ContinueTarget {
  moduleSlug: string;
  moduleTitle: string;
  lessonSlug: string;
  lessonTitle: string;
  durationMinutes: number;
}

/** The first incomplete lesson in course order, or null when the
 * whole course is complete. This is the exact Continue Learning
 * target; it never guesses. */
export function findContinueTarget(
  modules: ModuleSummaryWithProgress[]
): ContinueTarget | null {
  for (const courseModule of modules) {
    for (const lesson of courseModule.lessons) {
      if (!lesson.completed) {
        return {
          moduleSlug: courseModule.slug,
          moduleTitle: courseModule.title,
          lessonSlug: lesson.slug,
          lessonTitle: lesson.title,
          durationMinutes: lesson.durationMinutes,
        };
      }
    }
  }
  return null;
}

export type LessonFilter = "all" | "completed" | "not-started" | "bookmarked";

export function lessonMatchesFilter(
  lesson: { completed: boolean; bookmarked: boolean },
  filter: LessonFilter
): boolean {
  if (filter === "completed") {
    return lesson.completed;
  }
  if (filter === "not-started") {
    return !lesson.completed;
  }
  if (filter === "bookmarked") {
    return lesson.bookmarked;
  }
  return true;
}

/** Filters modules by a search query and a lesson state. A module
 * stays visible when its own title/description matches the query (all
 * its lessons show) or when at least one lesson matches both. */
export function filterModules(
  modules: ModuleSummaryWithProgress[],
  query: string,
  filter: LessonFilter
): ModuleSummaryWithProgress[] {
  const needle = query.trim().toLowerCase();
  const result: ModuleSummaryWithProgress[] = [];
  for (const courseModule of modules) {
    const moduleMatches =
      needle.length === 0 ||
      courseModule.title.toLowerCase().includes(needle) ||
      courseModule.description.toLowerCase().includes(needle);
    const lessons = courseModule.lessons.filter((lesson) => {
      if (!lessonMatchesFilter(lesson, filter)) {
        return false;
      }
      if (moduleMatches) {
        return true;
      }
      return (
        lesson.title.toLowerCase().includes(needle) ||
        lesson.description.toLowerCase().includes(needle)
      );
    });
    if (lessons.length > 0) {
      result.push({ ...courseModule, lessons });
    }
  }
  return result;
}

export interface PracticeProblem {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  moduleSlug: string;
  moduleTitle: string;
  lessonSlug: string;
  lessonTitle: string;
  /** True only when a persisted accepted submission exists. */
  solved: boolean;
}

export function filterPracticeProblems(
  problems: PracticeProblem[],
  query: string,
  difficulty: string,
  moduleSlug: string
): PracticeProblem[] {
  const needle = query.trim().toLowerCase();
  return problems.filter((problem) => {
    if (difficulty !== "all" && problem.difficulty !== difficulty) {
      return false;
    }
    if (moduleSlug !== "all" && problem.moduleSlug !== moduleSlug) {
      return false;
    }
    if (needle.length === 0) {
      return true;
    }
    return (
      problem.title.toLowerCase().includes(needle) ||
      problem.description.toLowerCase().includes(needle) ||
      problem.moduleTitle.toLowerCase().includes(needle) ||
      problem.lessonTitle.toLowerCase().includes(needle)
    );
  });
}

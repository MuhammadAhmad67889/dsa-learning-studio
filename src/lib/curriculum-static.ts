import { modules as seedModules } from "../../prisma/seed-data/curriculum";
import type { PracticeProblem } from "./curriculum-view";
import type { LessonDetail, ModuleSummaryWithProgress } from "./lessons";
import type { ProblemDetail } from "./problems";

/**
 * Static fallback content built from the seed curriculum, for when
 * the database cannot be reached. The seed data is the same content
 * the database was seeded with, so reading pages can still show the
 * real outline — clearly labelled, with no progress invented.
 *
 * Server-only: the seed data includes quiz answers, so nothing in
 * this file may be imported by a client component.
 */

/** Difficulty of each lesson's practice problem, from the seed data.
 * Lessons themselves carry no difficulty field, so this is the honest
 * source; it is labelled as problem difficulty wherever shown. */
export function lessonProblemDifficulty(lessonSlug: string): string | null {
  for (const courseModule of seedModules) {
    for (const lesson of courseModule.lessons) {
      if (lesson.slug === lessonSlug) {
        return lesson.problem?.difficulty ?? null;
      }
    }
  }
  return null;
}

/** The full outline with no progress flags, for database-down reading. */
export function staticModules(): ModuleSummaryWithProgress[] {
  return seedModules.map((courseModule) => ({
    id: courseModule.slug,
    slug: courseModule.slug,
    title: courseModule.title,
    description: courseModule.description,
    order: courseModule.order,
    lessons: courseModule.lessons.map((lesson) => ({
      id: lesson.slug,
      slug: lesson.slug,
      title: lesson.title,
      description: lesson.description,
      order: lesson.order,
      durationMinutes: lesson.durationMinutes,
      completed: false,
      bookmarked: false,
    })),
    completedCount: 0,
    totalCount: courseModule.lessons.length,
  }));
}

interface SeedStep {
  title: string;
  paragraphs: string[];
}

function seedSteps(content: unknown): SeedStep[] {
  if (typeof content !== "object" || content === null) {
    return [];
  }
  const raw = content as Record<string, unknown>;
  if (!Array.isArray(raw.steps)) {
    return [];
  }
  const steps: SeedStep[] = [];
  for (const entry of raw.steps) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }
    const step = entry as Record<string, unknown>;
    if (typeof step.title === "string" && Array.isArray(step.paragraphs)) {
      steps.push({
        title: step.title,
        paragraphs: step.paragraphs.filter(
          (item): item is string => typeof item === "string"
        ),
      });
    }
  }
  return steps;
}

function seedVisualization(content: unknown): LessonDetail["visualization"] {
  if (typeof content !== "object" || content === null) {
    return null;
  }
  const raw = content as Record<string, unknown>;
  if (
    typeof raw.visualization === "object" &&
    raw.visualization !== null &&
    typeof (raw.visualization as Record<string, unknown>).kind === "string"
  ) {
    return raw.visualization as LessonDetail["visualization"];
  }
  return null;
}

/** One lesson from the seed data, shaped like the database detail.
 * Used only when the database cannot be reached; progress flags are
 * false because nothing is known about the reader in that state. */
export function staticLessonDetail(
  moduleSlug: string,
  lessonSlug: string
): LessonDetail | null {
  const flat: { moduleSlug: string; lessonSlug: string; title: string }[] =
    [];
  for (const courseModule of seedModules) {
    for (const lesson of courseModule.lessons) {
      flat.push({
        moduleSlug: courseModule.slug,
        lessonSlug: lesson.slug,
        title: lesson.title,
      });
    }
  }
  const index = flat.findIndex(
    (item) => item.moduleSlug === moduleSlug && item.lessonSlug === lessonSlug
  );
  if (index === -1) {
    return null;
  }
  const courseModule = seedModules.find((item) => item.slug === moduleSlug);
  const lesson = courseModule?.lessons.find((item) => item.slug === lessonSlug);
  if (!courseModule || !lesson) {
    return null;
  }
  return {
    id: lesson.slug,
    slug: lesson.slug,
    title: lesson.title,
    description: lesson.description,
    order: lesson.order,
    durationMinutes: lesson.durationMinutes,
    module: {
      slug: courseModule.slug,
      title: courseModule.title,
      order: courseModule.order,
    },
    steps: seedSteps(lesson.content),
    visualization: seedVisualization(lesson.content),
    problem: lesson.problem
      ? {
        slug: lesson.problem.slug,
        title: lesson.problem.title,
        description: lesson.problem.description,
        difficulty: lesson.problem.difficulty,
        starterCode: lesson.problem.starterCode,
        language: lesson.problem.language,
        visibleTestCases: lesson.problem.testCases
          .filter((testCase) => !testCase.isHidden)
          .map((testCase) => ({
            input: testCase.input,
            expectedOutput: testCase.expectedOutput,
            order: testCase.order,
          })),
      }
      : null,
    quizQuestionCount: lesson.quiz?.length ?? 0,
    completed: false,
    bookmarked: false,
    prevLesson: index > 0 ? flat[index - 1] : null,
    nextLesson: index + 1 < flat.length ? flat[index + 1] : null,
  };
}

/** One problem from the seed data, for database-down reading. */
export function staticProblemDetail(slug: string): ProblemDetail | null {
  for (const courseModule of seedModules) {
    for (const lesson of courseModule.lessons) {
      if (lesson.problem && lesson.problem.slug === slug) {
        return {
          slug: lesson.problem.slug,
          title: lesson.problem.title,
          description: lesson.problem.description,
          difficulty: lesson.problem.difficulty,
          starterCode: lesson.problem.starterCode,
          language: lesson.problem.language,
          timeLimitMs: lesson.problem.timeLimitMs,
          memoryLimitMb: lesson.problem.memoryLimitMb,
          lesson: { slug: lesson.slug, title: lesson.title },
          module: { slug: courseModule.slug, title: courseModule.title },
          visibleTestCases: lesson.problem.testCases
            .filter((testCase) => !testCase.isHidden)
            .map((testCase) => ({
              input: testCase.input,
              expectedOutput: testCase.expectedOutput,
              order: testCase.order,
            })),
        };
      }
    }
  }
  return null;
}

/** All 24 practice problems from the seed data. The practice page
 * overlays real solved state from submissions when signed in. */
export function staticPracticeProblems(): PracticeProblem[] {
  const problems: PracticeProblem[] = [];
  for (const courseModule of seedModules) {
    for (const lesson of courseModule.lessons) {
      if (!lesson.problem) {
        continue;
      }
      problems.push({
        slug: lesson.problem.slug,
        title: lesson.problem.title,
        description: lesson.problem.description,
        difficulty: lesson.problem.difficulty,
        moduleSlug: courseModule.slug,
        moduleTitle: courseModule.title,
        lessonSlug: lesson.slug,
        lessonTitle: lesson.title,
        solved: false,
      });
    }
  }
  return problems;
}


/** Problem difficulty per lesson slug, for the curriculum list. Built
 * on the server so the seed data stays out of the client bundle. */
export function lessonDifficultyMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const courseModule of seedModules) {
    for (const lesson of courseModule.lessons) {
      if (lesson.problem) {
        map[lesson.slug] = lesson.problem.difficulty;
      }
    }
  }
  return map;
}

import type { LessonsDb } from "./db";

/**
 * Lesson reading service. All lessons are public to read; completing a
 * lesson or bookmarking it needs a signed-in account (enforced by the
 * progress/bookmark services and the route handlers, not here).
 *
 * Nothing in this file ever returns hidden test cases or quiz answers:
 * the serializers below strip them before any data leaves the server.
 */

export class NotFoundError extends Error {
  readonly status = 404;

  constructor(message = "That lesson does not exist.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export interface LessonStep {
  title: string;
  paragraphs: string[];
}

export type VisualizationKind =
  | "array"
  | "linked-list"
  | "stack"
  | "queue"
  | "tree"
  | "graph"
  | "sorting"
  | "hash"
  | "dp";

export type VisualizationConfig = {
  kind: VisualizationKind;
} & Record<string, unknown>;

export interface LessonContent {
  steps: LessonStep[];
  visualization: VisualizationConfig | null;
}

export interface ModuleSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  order: number;
  lessons: LessonSummary[];
}

export interface LessonSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  order: number;
  durationMinutes: number;
}

export interface LessonSummaryWithProgress extends LessonSummary {
  completed: boolean;
  bookmarked: boolean;
}

export interface ModuleSummaryWithProgress {
  id: string;
  slug: string;
  title: string;
  description: string;
  order: number;
  lessons: LessonSummaryWithProgress[];
  completedCount: number;
  totalCount: number;
}

export interface PublicTestCase {
  input: string;
  expectedOutput: string;
  order: number;
}

export interface PublicProblem {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  starterCode: string;
  language: string;
  visibleTestCases: PublicTestCase[];
}

export interface LessonDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  order: number;
  durationMinutes: number;
  module: { slug: string; title: string; order: number };
  steps: LessonStep[];
  visualization: VisualizationConfig | null;
  problem: PublicProblem | null;
  quizQuestionCount: number;
  completed: boolean;
  bookmarked: boolean;
  prevLesson: LessonLink | null;
  nextLesson: LessonLink | null;
}

export interface LessonLink {
  moduleSlug: string;
  lessonSlug: string;
  title: string;
}

interface ModuleRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  order: number;
  lessons?: LessonRow[];
}

interface LessonRow {
  id: string;
  slug: string;
  moduleId: string;
  title: string;
  description: string;
  order: number;
  content: unknown;
  durationMinutes: number;
  module?: ModuleRow;
  problems?: ProblemRow[];
  quiz?: QuizRow | null;
}

interface ProblemRow {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  starterCode: string;
  language: string;
  testCases?: TestCaseRow[];
}

interface TestCaseRow {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  order: number;
}

interface QuizRow {
  questions?: { id: string }[];
}

/** Reads the stored lesson content JSON into typed steps. Tolerates the
 * older single-string `body` step shape, so old seed rows still read. */
export function parseLessonContent(content: unknown): LessonContent {
  if (typeof content !== "object" || content === null) {
    return { steps: [], visualization: null };
  }
  const raw = content as Record<string, unknown>;
  const steps: LessonStep[] = [];
  if (Array.isArray(raw.steps)) {
    for (const entry of raw.steps) {
      if (typeof entry !== "object" || entry === null) {
        continue;
      }
      const step = entry as Record<string, unknown>;
      const title = typeof step.title === "string" ? step.title : "";
      let paragraphs: string[] = [];
      if (Array.isArray(step.paragraphs)) {
        paragraphs = step.paragraphs.filter(
          (item): item is string => typeof item === "string"
        );
      } else if (typeof step.body === "string") {
        paragraphs = [step.body];
      }
      if (title.length > 0 && paragraphs.length > 0) {
        steps.push({ title, paragraphs });
      }
    }
  }
  let visualization: VisualizationConfig | null = null;
  if (
    typeof raw.visualization === "object" &&
    raw.visualization !== null &&
    typeof (raw.visualization as Record<string, unknown>).kind === "string"
  ) {
    visualization = raw.visualization as VisualizationConfig;
  }
  return { steps, visualization };
}

function toLessonSummary(row: LessonRow): LessonSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    order: row.order,
    durationMinutes: row.durationMinutes,
  };
}

function toModuleSummary(row: ModuleRow): ModuleSummary {
  const lessons = (row.lessons ?? [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(toLessonSummary);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    order: row.order,
    lessons,
  };
}

export async function getModules(db: LessonsDb): Promise<ModuleSummary[]> {
  const rows = (await db.module.findMany({
    orderBy: { order: "asc" },
    include: { lessons: { orderBy: { order: "asc" } } },
  })) as unknown as ModuleRow[];
  return rows.map(toModuleSummary);
}

export async function getModuleBySlug(
  db: LessonsDb,
  slug: string
): Promise<ModuleSummary | null> {
  const row = (await db.module.findUnique({
    where: { slug },
    include: { lessons: { orderBy: { order: "asc" } } },
  })) as unknown as ModuleRow | null;
  return row ? toModuleSummary(row) : null;
}

/** Finds a lesson by slug and checks it belongs to the given module. */
export async function getLessonBySlug(
  db: LessonsDb,
  moduleSlug: string,
  lessonSlug: string
): Promise<LessonRow> {
  const row = (await db.lesson.findUnique({
    where: { slug: lessonSlug },
    include: {
      module: true,
      problems: { include: { testCases: { orderBy: { order: "asc" } } } },
      quiz: { include: { questions: { orderBy: { order: "asc" } } } },
    },
  })) as unknown as LessonRow | null;
  if (!row || !row.module || row.module.slug !== moduleSlug) {
    throw new NotFoundError();
  }
  return row;
}

/** The lesson after the given one: next in the module, else the first
 * lesson of the next module, else null at the end of the course. */
export async function getNextLesson(
  db: LessonsDb,
  moduleSlug: string,
  lessonSlug: string
): Promise<LessonLink | null> {
  const modules = await getModules(db);
  for (let i = 0; i < modules.length; i += 1) {
    const courseModule = modules[i];
    if (courseModule.slug !== moduleSlug) {
      continue;
    }
    const index = courseModule.lessons.findIndex(
      (lesson) => lesson.slug === lessonSlug
    );
    if (index === -1) {
      return null;
    }
    if (index + 1 < courseModule.lessons.length) {
      const next = courseModule.lessons[index + 1];
      return { moduleSlug, lessonSlug: next.slug, title: next.title };
    }
    const nextModule = modules[i + 1];
    if (nextModule && nextModule.lessons.length > 0) {
      const next = nextModule.lessons[0];
      return {
        moduleSlug: nextModule.slug,
        lessonSlug: next.slug,
        title: next.title,
      };
    }
    return null;
  }
  return null;
}

/** Mirror of getNextLesson, walking backwards through the course. */
export async function getPrevLesson(
  db: LessonsDb,
  moduleSlug: string,
  lessonSlug: string
): Promise<LessonLink | null> {
  const modules = await getModules(db);
  for (let i = 0; i < modules.length; i += 1) {
    const courseModule = modules[i];
    if (courseModule.slug !== moduleSlug) {
      continue;
    }
    const index = courseModule.lessons.findIndex(
      (lesson) => lesson.slug === lessonSlug
    );
    if (index === -1) {
      return null;
    }
    if (index > 0) {
      const prev = courseModule.lessons[index - 1];
      return { moduleSlug, lessonSlug: prev.slug, title: prev.title };
    }
    const prevModule = modules[i - 1];
    if (prevModule && prevModule.lessons.length > 0) {
      const prev = prevModule.lessons[prevModule.lessons.length - 1];
      return {
        moduleSlug: prevModule.slug,
        lessonSlug: prev.slug,
        title: prev.title,
      };
    }
    return null;
  }
  return null;
}

/** Every module with its lessons, each lesson flagged completed and
 * bookmarked for the given user (both false for a guest). */
export async function listLessonsWithProgress(
  db: LessonsDb,
  userId: string | null
): Promise<ModuleSummaryWithProgress[]> {
  const modules = await getModules(db);
  let completedIds = new Set<string>();
  let bookmarkedIds = new Set<string>();
  if (userId) {
    const progress = (await db.progress.findMany({
      where: { userId },
    })) as unknown as { lessonId: string }[];
    completedIds = new Set(progress.map((row) => row.lessonId));
    const bookmarks = (await db.bookmark.findMany({
      where: { userId },
    })) as unknown as { lessonId: string }[];
    bookmarkedIds = new Set(bookmarks.map((row) => row.lessonId));
  }
  return modules.map((courseModule) => {
    const lessons = courseModule.lessons.map((lesson) => ({
      ...lesson,
      completed: completedIds.has(lesson.id),
      bookmarked: bookmarkedIds.has(lesson.id),
    }));
    return {
      ...courseModule,
      lessons,
      completedCount: lessons.filter((lesson) => lesson.completed).length,
      totalCount: lessons.length,
    };
  });
}

/** The problem with hidden test cases removed. Visible cases keep their
 * order so the lesson page can show them as examples. */
export function toPublicProblem(problem: ProblemRow): PublicProblem {
  const visibleTestCases = (problem.testCases ?? [])
    .filter((testCase) => !testCase.isHidden)
    .sort((a, b) => a.order - b.order)
    .map((testCase) => ({
      input: testCase.input,
      expectedOutput: testCase.expectedOutput,
      order: testCase.order,
    }));
  return {
    slug: problem.slug,
    title: problem.title,
    description: problem.description,
    difficulty: problem.difficulty,
    starterCode: problem.starterCode,
    language: problem.language,
    visibleTestCases,
  };
}

/** Builds the lesson detail a reader sees. Quiz answers are never
 * included: only the number of questions is exposed here. */
export function toLessonDetail(
  row: LessonRow,
  options: {
    completed: boolean;
    bookmarked: boolean;
    prevLesson: LessonLink | null;
    nextLesson: LessonLink | null;
  }
): LessonDetail {
  const content = parseLessonContent(row.content);
  const problemRow = (row.problems ?? [])[0];
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    order: row.order,
    durationMinutes: row.durationMinutes,
    module: {
      slug: row.module!.slug,
      title: row.module!.title,
      order: row.module!.order,
    },
    steps: content.steps,
    visualization: content.visualization,
    problem: problemRow ? toPublicProblem(problemRow) : null,
    quizQuestionCount: row.quiz?.questions?.length ?? 0,
    completed: options.completed,
    bookmarked: options.bookmarked,
    prevLesson: options.prevLesson,
    nextLesson: options.nextLesson,
  };
}

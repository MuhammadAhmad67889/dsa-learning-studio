import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isBookmarked } from "@/lib/bookmarks";
import {
  lessonProblemDifficulty,
  staticLessonDetail,
  staticModules,
} from "@/lib/curriculum-static";
import {
  getLessonBySlug,
  getNextLesson,
  getPrevLesson,
  listLessonsWithProgress,
  NotFoundError,
  toLessonDetail,
  type LessonDetail,
} from "@/lib/lessons";
import { isLessonComplete } from "@/lib/progress";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { lessonsDb, sessionDb } from "@/lib/session-store";
import { LessonReader } from "@/components/lesson-reader";
import {
  Alert,
  Badge,
  DifficultyBadge,
  PageContainer,
  ProgressBar,
} from "@/components/ui";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the admin page).
export const instant = false;

/**
 * /lessons/[module]/[lesson] — the lesson reader. Public to read; the
 * mark-complete and bookmark buttons need a signed-in account. If the
 * database cannot be reached, the same lesson is served from the
 * static curriculum with a clear notice and no invented progress.
 */
export default async function LessonPage({
  params,
}: {
  params: Promise<{ module: string; lesson: string }>;
}) {
  const { module, lesson } = await params;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;

  let detail: LessonDetail | null = null;
  let signedIn = false;
  let databaseDown = false;
  let moduleCompleted = 0;
  let moduleTotal = 0;

  try {
    const row = await getLessonBySlug(lessonsDb, module, lesson);
    const found = await getSessionFromCookie(sessionDb, cookieHeader);
    signedIn = found !== null;
    const [completed, bookmarked, prevLesson, nextLesson, modules] =
      await Promise.all([
        found
          ? isLessonComplete(lessonsDb, found.user.id, row.id)
          : Promise.resolve(false),
        found
          ? isBookmarked(lessonsDb, found.user.id, row.id)
          : Promise.resolve(false),
        getPrevLesson(lessonsDb, module, lesson),
        getNextLesson(lessonsDb, module, lesson),
        listLessonsWithProgress(lessonsDb, found ? found.user.id : null),
      ]);
    detail = toLessonDetail(row, {
      completed,
      bookmarked,
      prevLesson,
      nextLesson,
    });
    const currentModule = modules.find((item) => item.slug === module);
    moduleCompleted = currentModule?.completedCount ?? 0;
    moduleTotal = currentModule?.totalCount ?? 0;
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    databaseDown = true;
    detail = staticLessonDetail(module, lesson);
    if (!detail) {
      notFound();
    }
    const currentModule = staticModules().find((item) => item.slug === module);
    moduleTotal = currentModule?.totalCount ?? 0;
  }

  if (!detail) {
    notFound();
  }

  const difficulty = lessonProblemDifficulty(detail.slug);

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link className="hover:text-foreground hover:underline" href="/lessons">
              Learn
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              className="hover:text-foreground hover:underline"
              href={`/lessons#module-${detail.module.slug}`}
            >
              Module {detail.module.order}: {detail.module.title}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-foreground">
            {detail.title}
          </li>
        </ol>
      </nav>

      <header className="mt-6 max-w-3xl">
        <p className="text-sm font-semibold tracking-wide text-accent uppercase">
          Module {detail.module.order} · Lesson {detail.order}
          {moduleTotal > 0 ? ` of ${moduleTotal}` : ""}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          {detail.title}
        </h1>
        <p className="mt-3 text-base leading-7 text-muted">
          {detail.description}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge>About {detail.durationMinutes} minutes</Badge>
          <Badge>{detail.steps.length} steps</Badge>
          {difficulty ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              Practice difficulty <DifficultyBadge difficulty={difficulty} />
            </span>
          ) : null}
          {detail.completed ? <Badge tone="success">✓ Completed</Badge> : null}
          {detail.bookmarked ? <Badge tone="warning">★ Bookmarked</Badge> : null}
        </div>
        {signedIn && moduleTotal > 0 ? (
          <div className="mt-5 max-w-md">
            <p className="text-sm text-muted">
              {detail.module.title}: {moduleCompleted} of {moduleTotal}{" "}
              lessons completed
            </p>
            <ProgressBar
              value={moduleCompleted}
              max={moduleTotal}
              label={`${detail.module.title} progress`}
              className="mt-2"
            />
          </div>
        ) : null}
      </header>

      {databaseDown ? (
        <div className="mt-6">
          <Alert tone="warning" title="Live progress is unavailable">
            The database cannot be reached right now, so this lesson is
            shown from the static curriculum. Reading works; progress,
            bookmarks, and quiz scores will return when the database is
            back.
          </Alert>
        </div>
      ) : null}

      <div className="mt-8">
        <LessonReader lesson={detail} signedIn={signedIn} />
      </div>
    </PageContainer>
  );
}

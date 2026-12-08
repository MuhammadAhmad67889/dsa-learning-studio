import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isBookmarked } from "@/lib/bookmarks";
import {
  getLessonBySlug,
  getNextLesson,
  getPrevLesson,
  NotFoundError,
  toLessonDetail,
} from "@/lib/lessons";
import { isLessonComplete } from "@/lib/progress";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { lessonsDb, sessionDb } from "@/lib/session-store";
import { LessonReader } from "@/components/lesson-reader";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the admin page).
export const instant = false;

/**
 * /lessons/[module]/[lesson] — the lesson reader. Public to read; the
 * mark-complete and bookmark buttons need a signed-in account and call
 * the API, so a guest sees them and is told to sign in by the API's
 * 401 response.
 */
export default async function LessonPage({
  params,
}: {
  params: Promise<{ module: string; lesson: string }>;
}) {
  const { module, lesson } = await params;
  let row;
  try {
    row = await getLessonBySlug(lessonsDb, module, lesson);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
  const found = await getSessionFromCookie(sessionDb, cookieHeader);
  const [completed, bookmarked, prevLesson, nextLesson] = await Promise.all([
    found ? isLessonComplete(lessonsDb, found.user.id, row.id) : Promise.resolve(false),
    found ? isBookmarked(lessonsDb, found.user.id, row.id) : Promise.resolve(false),
    getPrevLesson(lessonsDb, module, lesson),
    getNextLesson(lessonsDb, module, lesson),
  ]);
  const detail = toLessonDetail(row, { completed, bookmarked, prevLesson, nextLesson });

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-3xl px-6 py-12">
        <nav className="flex items-center gap-4 text-sm">
          <Link className="underline underline-offset-2" href="/lessons">
            ← All lessons
          </Link>
          <Link className="underline underline-offset-2" href="/dashboard">
            Dashboard
          </Link>
          {!found ? (
            <Link className="ml-auto underline underline-offset-2" href="/login">
              Sign in to track progress
            </Link>
          ) : null}
        </nav>
        <header className="mt-8">
          <p className="text-sm font-medium text-zinc-500">
            Module {detail.module.order}: {detail.module.title}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{detail.title}</h1>
          <p className="mt-2 leading-7 text-zinc-600 dark:text-zinc-400">
            {detail.description}
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            About {detail.durationMinutes} minutes · {detail.steps.length} steps
          </p>
        </header>
        <div className="mt-8">
          <LessonReader lesson={detail} />
        </div>
      </main>
    </div>
  );
}

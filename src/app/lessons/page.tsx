import { cookies } from "next/headers";
import Link from "next/link";
import { listLessonsWithProgress } from "@/lib/lessons";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { lessonsDb, sessionDb } from "@/lib/session-store";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the admin page).
export const instant = false;

/**
 * /lessons — the course outline as a working list. Signed-in readers
 * see a progress bar per module, a checkmark on completed lessons, and
 * a bookmark mark on saved ones. Guests see the same list, unflagged.
 */
export default async function LessonsPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
  const found = await getSessionFromCookie(sessionDb, cookieHeader);
  const modules = await listLessonsWithProgress(
    lessonsDb,
    found ? found.user.id : null
  );
  const totalLessons = modules.reduce(
    (total, courseModule) => total + courseModule.totalCount,
    0
  );
  const completedLessons = modules.reduce(
    (total, courseModule) => total + courseModule.completedCount,
    0
  );

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-3xl px-6 py-12">
        <nav className="flex items-center gap-4 text-sm">
          <Link className="underline underline-offset-2" href="/">
            Home
          </Link>
          <Link className="underline underline-offset-2" href="/dashboard">
            Dashboard
          </Link>
          {!found ? (
            <Link className="ml-auto underline underline-offset-2" href="/login">
              Sign in
            </Link>
          ) : null}
        </nav>
        <header className="mt-8">
          <h1 className="text-3xl font-bold tracking-tight">Lessons</h1>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            {modules.length} modules · {totalLessons} lessons.{" "}
            {found
              ? `You have completed ${completedLessons} of ${totalLessons}.`
              : "Sign in to track your progress and save bookmarks."}
          </p>
        </header>

        <div className="mt-8 space-y-8">
          {modules.map((courseModule) => (
            <section
              key={courseModule.slug}
              className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-lg font-semibold">
                  Module {courseModule.order}: {courseModule.title}
                </h2>
                <span className="text-sm text-zinc-500">
                  {courseModule.completedCount}/{courseModule.totalCount} done
                </span>
              </div>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                {courseModule.description}
              </p>
              {found ? (
                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                  role="progressbar"
                  aria-valuenow={courseModule.completedCount}
                  aria-valuemax={courseModule.totalCount}
                  aria-label={`${courseModule.title} progress`}
                >
                  <div
                    className="h-full bg-emerald-500"
                    style={{
                      width: `${
                        courseModule.totalCount === 0
                          ? 0
                          : (courseModule.completedCount /
                              courseModule.totalCount) *
                            100
                      }%`,
                    }}
                  />
                </div>
              ) : null}
              <ul className="mt-4 space-y-2">
                {courseModule.lessons.map((lesson) => (
                  <li
                    key={lesson.slug}
                    className="flex items-center gap-2 text-sm"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${
                        lesson.completed
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-zinc-300 text-transparent dark:border-zinc-700"
                      }`}
                      aria-label={lesson.completed ? "Completed" : "Not completed"}
                    >
                      ✓
                    </span>
                    <Link
                      className="font-medium underline-offset-2 hover:underline"
                      href={`/lessons/${courseModule.slug}/${lesson.slug}`}
                    >
                      {lesson.title}
                    </Link>
                    {lesson.bookmarked ? (
                      <span className="text-amber-600 dark:text-amber-400" title="Bookmarked">
                        ★
                      </span>
                    ) : null}
                    <span className="ml-auto shrink-0 text-zinc-500">
                      {lesson.durationMinutes} min
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}

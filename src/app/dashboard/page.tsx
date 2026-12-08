import { cookies } from "next/headers";
import Link from "next/link";
import { getUserAchievements } from "@/lib/achievements";
import { listBookmarks } from "@/lib/bookmarks";
import { listLessonsWithProgress } from "@/lib/lessons";
import { getUserProgress } from "@/lib/progress";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { achievementsDb, lessonsDb, sessionDb } from "@/lib/session-store";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the admin page).
export const instant = false;

/**
 * /dashboard — the signed-in student's overview: overall progress,
 * streak, per-module bars, recent completions, bookmarks, and a
 * continue-where-you-left-off link. A guest sees a sign-in prompt,
 * not an error.
 */
export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
  const found = await getSessionFromCookie(sessionDb, cookieHeader);

  if (!found) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <main className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-2xl font-bold tracking-tight">Your dashboard</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Sign in to see your progress, streak, and bookmarks.
          </p>
          <p className="mt-6 flex justify-center gap-4 text-sm">
            <Link
              className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
              href="/login"
            >
              Sign in
            </Link>
            <Link className="underline underline-offset-2" href="/lessons">
              Browse lessons
            </Link>
          </p>
        </main>
      </div>
    );
  }

  const user = found.user;
  const [progress, bookmarks, modules, achievements] = await Promise.all([
    getUserProgress(lessonsDb, user, user.id),
    listBookmarks(lessonsDb, user, user.id),
    listLessonsWithProgress(lessonsDb, user.id),
    getUserAchievements(achievementsDb, user.id),
  ]);

  const latestEarned = achievements.achievements
    .filter((achievement) => achievement.earned && achievement.earnedAt)
    .sort((a, b) =>
      (b.earnedAt as string).localeCompare(a.earnedAt as string)
    )
    .slice(0, 3);

  let continueLink: { moduleSlug: string; lessonSlug: string; title: string } | null = null;
  for (const courseModule of modules) {
    const next = courseModule.lessons.find((lesson) => !lesson.completed);
    if (next) {
      continueLink = {
        moduleSlug: courseModule.slug,
        lessonSlug: next.slug,
        title: next.title,
      };
      break;
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-3xl px-6 py-12">
        <nav className="flex items-center gap-4 text-sm">
          <Link className="underline underline-offset-2" href="/">
            Home
          </Link>
          <Link className="underline underline-offset-2" href="/lessons">
            All lessons
          </Link>
        </nav>
        <header className="mt-8">
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">{user.email}</p>
        </header>

        <section className="mt-8 grid gap-4 sm:grid-cols-3" aria-label="Overview">
          <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm text-zinc-500">Progress</p>
            <p className="mt-1 text-2xl font-bold">
              {progress.completedCount}/{progress.totalLessons}
            </p>
            <p className="text-sm text-zinc-500">{progress.completedPercentage}% complete</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm text-zinc-500">Streak</p>
            <p className="mt-1 text-2xl font-bold">
              {progress.streakDays} {progress.streakDays === 1 ? "day" : "days"}
            </p>
            <p className="text-sm text-zinc-500">Consecutive days with a completed lesson</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm text-zinc-500">Bookmarks</p>
            <p className="mt-1 text-2xl font-bold">{bookmarks.length}</p>
            <p className="text-sm text-zinc-500">Saved lessons</p>
          </div>
        </section>

        {continueLink ? (
          <p className="mt-6">
            <Link
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
              href={`/lessons/${continueLink.moduleSlug}/${continueLink.lessonSlug}`}
            >
              Continue: {continueLink.title} →
            </Link>
          </p>
        ) : (
          <p className="mt-6 rounded-lg border border-emerald-500 bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
            You have completed every lesson. Well done.
          </p>
        )}

        <section className="mt-8" aria-label="Achievements">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold">Achievements</h2>
            <Link className="text-sm underline underline-offset-2" href="/achievements">
              See all →
            </Link>
          </div>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            You have earned {achievements.earnedCount} of{" "}
            {achievements.totalCount} achievements.
          </p>
          {latestEarned.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              No achievements yet. Complete a lesson or score a perfect
              quiz to earn your first one.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {latestEarned.map((achievement) => (
                <li key={achievement.id} className="flex items-baseline gap-2">
                  <span aria-hidden="true">🏆</span>
                  <span className="font-medium">{achievement.title}</span>
                  <span className="text-zinc-500">
                    ·{" "}
                    {achievement.earnedAt
                      ? new Date(achievement.earnedAt).toLocaleDateString()
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8" aria-label="Progress by module">
          <h2 className="text-xl font-semibold">Progress by module</h2>
          <ul className="mt-4 space-y-4">
            {progress.perModule.map((moduleProgress) => (
              <li key={moduleProgress.moduleSlug}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <Link
                    className="font-medium underline-offset-2 hover:underline"
                    href="/lessons"
                  >
                    {moduleProgress.moduleTitle}
                  </Link>
                  <span className="text-zinc-500">
                    {moduleProgress.completed}/{moduleProgress.total}
                  </span>
                </div>
                <div
                  className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                  role="progressbar"
                  aria-valuenow={moduleProgress.completed}
                  aria-valuemax={moduleProgress.total}
                  aria-label={`${moduleProgress.moduleTitle} progress`}
                >
                  <div
                    className="h-full bg-emerald-500"
                    style={{
                      width: `${
                        moduleProgress.total === 0
                          ? 0
                          : (moduleProgress.completed / moduleProgress.total) * 100
                      }%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8" aria-label="Recent completions">
          <h2 className="text-xl font-semibold">Recent completions</h2>
          {progress.recent.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              No lessons completed yet. Your recent completions will show up here.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {progress.recent.map((item) => (
                <li key={item.lessonId} className="flex items-baseline gap-2">
                  <span className="text-emerald-600">✓</span>
                  <Link
                    className="font-medium underline-offset-2 hover:underline"
                    href={`/lessons/${item.moduleSlug}/${item.lessonSlug}`}
                  >
                    {item.lessonTitle}
                  </Link>
                  <span className="text-zinc-500">
                    · {item.moduleTitle} ·{" "}
                    {new Date(item.completedAt).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8" aria-label="Bookmarked lessons">
          <h2 className="text-xl font-semibold">Bookmarked lessons</h2>
          {bookmarks.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              No bookmarks yet. Use the bookmark button on any lesson to save it here.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {bookmarks.map((bookmark) => (
                <li key={bookmark.lessonId} className="flex items-baseline gap-2">
                  <span className="text-amber-600">★</span>
                  <Link
                    className="font-medium underline-offset-2 hover:underline"
                    href={`/lessons/${bookmark.moduleSlug}/${bookmark.lessonSlug}`}
                  >
                    {bookmark.lessonTitle}
                  </Link>
                  <span className="text-zinc-500">· {bookmark.moduleTitle}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

import { cookies } from "next/headers";
import Link from "next/link";
import { getUserAchievements } from "@/lib/achievements";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { achievementsDb, sessionDb } from "@/lib/session-store";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the dashboard page).
export const instant = false;

/**
 * /achievements — the signed-in student's achievements, recomputed
 * from their real progress, quiz attempts and submissions. Earned
 * achievements show the date they were earned; locked ones show how
 * far along the user is. A guest sees a sign-in prompt, not an error.
 */
export default async function AchievementsPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
  const found = await getSessionFromCookie(sessionDb, cookieHeader);

  if (!found) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <main className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-2xl font-bold tracking-tight">Achievements</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Sign in to see the achievements you have earned.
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

  const result = await getUserAchievements(achievementsDb, found.user.id);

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
          <Link className="underline underline-offset-2" href="/lessons">
            All lessons
          </Link>
        </nav>
        <header className="mt-8">
          <h1 className="text-3xl font-bold tracking-tight">Achievements</h1>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            You have earned {result.earnedCount} of {result.totalCount}{" "}
            achievements. They are worked out from your real lessons,
            quizzes and solved problems — never claimed by hand.
          </p>
        </header>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {result.achievements.map((achievement) => (
            <li
              key={achievement.id}
              className={`rounded-lg border p-5 ${
                achievement.earned
                  ? "border-emerald-500 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950"
                  : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
              }`}
            >
              <p className="flex items-center gap-2 font-semibold">
                <span aria-hidden="true">
                  {achievement.earned ? "🏆" : "🔒"}
                </span>
                {achievement.title}
              </p>
              <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                {achievement.description}
              </p>
              {achievement.earned && achievement.earnedAt ? (
                <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  Earned on{" "}
                  {new Date(achievement.earnedAt).toLocaleDateString()}
                </p>
              ) : (
                <p className="mt-3 text-sm text-zinc-500">
                  {achievement.progressText}
                </p>
              )}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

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
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-md px-4 py-14">
        <div className="rounded-card border border-border bg-surface p-6 text-center shadow-card">
          <h1 className="text-2xl font-bold tracking-tight">Achievements</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Sign in to see the achievements you have earned.
          </p>
          <p className="mt-6 flex justify-center gap-4 text-sm">
            <Link
              className="inline-flex min-h-11 items-center rounded-control bg-accent px-4 py-2 font-medium text-accent-foreground hover:bg-accent-hover"
              href="/login"
            >
              Sign in
            </Link>
            <Link className="underline underline-offset-2" href="/lessons">
              Browse lessons
            </Link>
          </p>
        </div>
      </main>
    );
  }

  const result = await getUserAchievements(achievementsDb, found.user.id);

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">Achievements</h1>
          <p className="mt-2 text-muted">
            You have earned {result.earnedCount} of {result.totalCount}{" "}
            achievements. They are worked out from your real lessons,
            quizzes and solved problems — never claimed by hand.
          </p>
        </header>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {result.achievements.map((achievement) => (
            <li
              key={achievement.id}
              className={`rounded-card border p-5 ${achievement.earned
                  ? "border-success bg-success-soft"
                  : "border-border bg-surface"
                }`}
            >
              <p className="flex items-center gap-2 font-semibold">
                <span aria-hidden="true">
                  {achievement.earned ? "🏆" : "🔒"}
                </span>
                {achievement.title}
              </p>
              <p className="mt-1 text-sm leading-6 text-muted">
                {achievement.description}
              </p>
              {achievement.earned && achievement.earnedAt ? (
                <p className="mt-3 text-sm font-medium text-success">
                  Earned on{" "}
                  {new Date(achievement.earnedAt).toLocaleDateString()}
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {achievement.progressText}
                </p>
              )}
            </li>
          ))}
        </ul>
    </main>
  );
}

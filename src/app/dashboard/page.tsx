import { cookies } from "next/headers";
import Link from "next/link";
import { getUserAchievements } from "@/lib/achievements";
import { listBookmarks } from "@/lib/bookmarks";
import { findContinueTarget } from "@/lib/curriculum-view";
import { listLessonsWithProgress } from "@/lib/lessons";
import { getUserProgress } from "@/lib/progress";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { achievementsDb, lessonsDb, sessionDb } from "@/lib/session-store";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageContainer,
  PageHeader,
  ProgressBar,
} from "@/components/ui";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the admin page).
export const instant = false;

export const metadata = { title: "Dashboard" };

interface QuizAttemptRow {
  score: number;
  totalQuestions: number;
  completedAt: Date;
}

/**
 * /dashboard — the signed-in student's overview. Every number comes
 * from persisted rows: progress, streak, quiz attempts, bookmarks,
 * achievements. A guest sees what an account gives them, not an error.
 */
export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
  const found = await getSessionFromCookie(sessionDb, cookieHeader).catch(
    () => null
  );

  if (!found) {
    return (
      <PageContainer>
        <PageHeader
          eyebrow="Dashboard"
          title="Your learning, in one place"
          description="An account tracks which lessons you have completed, your quiz scores, your bookmarks, and exactly where to continue next time. Reading lessons and visualizations is free without one."
        />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <h2 className="font-semibold">Progress that persists</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Completed lessons, module progress, and a continue link to
              your exact next lesson.
            </p>
          </Card>
          <Card className="p-5">
            <h2 className="font-semibold">Quiz scores</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Five questions per lesson, scored on the server, with your
              best score kept.
            </p>
          </Card>
          <Card className="p-5">
            <h2 className="font-semibold">Bookmarks</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Save lessons to revisit and find them again in one list.
            </p>
          </Card>
        </div>
        <p className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/register">Create account</ButtonLink>
          <ButtonLink href="/login" variant="secondary">
            Sign in
          </ButtonLink>
          <ButtonLink href="/lessons" variant="ghost">
            Browse lessons first
          </ButtonLink>
        </p>
      </PageContainer>
    );
  }

  const user = found.user;
  const [progress, bookmarks, modules, achievements, quizAttempts] =
    await Promise.all([
      getUserProgress(lessonsDb, user, user.id),
      listBookmarks(lessonsDb, user, user.id),
      listLessonsWithProgress(lessonsDb, user.id),
      getUserAchievements(achievementsDb, user.id),
      achievementsDb.quizAttempt.findMany({
        where: { userId: user.id },
        orderBy: { completedAt: "desc" },
      }) as Promise<QuizAttemptRow[]>,
    ]);

  const continueTarget = findContinueTarget(modules);
  const currentModule = continueTarget
    ? modules.find((item) => item.slug === continueTarget.moduleSlug)
    : null;
  const latestEarned = achievements.achievements
    .filter((achievement) => achievement.earned && achievement.earnedAt)
    .sort((a, b) =>
      (b.earnedAt as string).localeCompare(a.earnedAt as string)
    )
    .slice(0, 3);

  const quizAttemptCount = quizAttempts.length;
  const quizAveragePercent =
    quizAttemptCount === 0
      ? null
      : Math.round(
          (quizAttempts.reduce(
            (total, attempt) =>
              total +
              (attempt.totalQuestions === 0
                ? 0
                : attempt.score / attempt.totalQuestions),
            0
          ) /
            quizAttemptCount) *
            100
        );
  const perfectQuizzes = quizAttempts.filter(
    (attempt) =>
      attempt.totalQuestions > 0 && attempt.score === attempt.totalQuestions
  ).length;
  const isFirstTime =
    progress.completedCount === 0 &&
    quizAttemptCount === 0 &&
    bookmarks.length === 0;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Dashboard"
        title="Your progress"
        description={user.email}
      />

      {isFirstTime && continueTarget ? (
        <div className="mt-8">
          <EmptyState
            title="Start with your first lesson"
            description="You have not completed a lesson yet. The first one takes about 20 minutes and ends with a short practice problem and quiz."
            action={
              <ButtonLink
                href={`/lessons/${continueTarget.moduleSlug}/${continueTarget.lessonSlug}`}
              >
                Start: {continueTarget.lessonTitle} →
              </ButtonLink>
            }
          />
        </div>
      ) : null}

      <section
        className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        aria-label="Overview"
      >
        <Card className="p-5">
          <p className="text-sm text-muted">Lessons completed</p>
          <p className="mt-1 text-3xl font-bold">
            {progress.completedCount}
            <span className="text-lg text-muted">/{progress.totalLessons}</span>
          </p>
          <p className="text-sm text-muted">
            {progress.completedPercentage}% of the course
          </p>
          <ProgressBar
            value={progress.completedCount}
            max={progress.totalLessons}
            label="Overall course progress"
            className="mt-3"
          />
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">Current module</p>
          <p className="mt-1 text-xl font-bold">
            {currentModule ? currentModule.title : "Course complete"}
          </p>
          <p className="text-sm text-muted">
            {currentModule
              ? `Module ${currentModule.order} · ${currentModule.completedCount} of ${currentModule.totalCount} lessons done`
              : "Every module finished"}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">Quiz performance</p>
          {quizAttemptCount === 0 ? (
            <>
              <p className="mt-1 text-xl font-bold">No quizzes yet</p>
              <p className="text-sm text-muted">
                Your average score will appear here after your first quiz.
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 text-3xl font-bold">{quizAveragePercent}%</p>
              <p className="text-sm text-muted">
                Average across {quizAttemptCount}{" "}
                {quizAttemptCount === 1 ? "attempt" : "attempts"} ·{" "}
                {perfectQuizzes} perfect
              </p>
            </>
          )}
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">Streak &amp; bookmarks</p>
          <p className="mt-1 text-3xl font-bold">
            {progress.streakDays}
            <span className="text-lg text-muted">
              {" "}
              {progress.streakDays === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="text-sm text-muted">
            Consecutive days with a completed lesson · {bookmarks.length}{" "}
            {bookmarks.length === 1 ? "bookmark" : "bookmarks"}
          </p>
        </Card>
      </section>

      {continueTarget ? (
        <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 border-accent bg-accent-soft p-5 sm:p-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-accent-soft-foreground uppercase">
              Continue learning
            </p>
            <h2 className="mt-1 text-xl font-semibold text-accent-soft-foreground">
              {continueTarget.lessonTitle}
            </h2>
            <p className="text-sm text-accent-soft-foreground">
              {continueTarget.moduleTitle} · about{" "}
              {continueTarget.durationMinutes} minutes
            </p>
          </div>
          <ButtonLink
            href={`/lessons/${continueTarget.moduleSlug}/${continueTarget.lessonSlug}`}
          >
            Continue →
          </ButtonLink>
        </Card>
      ) : (
        <Card className="mt-6 border-success bg-success-soft p-5 sm:p-6">
          <h2 className="text-xl font-semibold text-success-soft-foreground">
            ✓ You have completed every lesson
          </h2>
          <p className="mt-1 text-sm text-success-soft-foreground">
            Revisit any lesson from the curriculum, or sharpen up in the
            practice hub.
          </p>
          <p className="mt-4">
            <ButtonLink href="/practice">Open practice</ButtonLink>
          </p>
        </Card>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section aria-label="Progress by module">
          <h2 className="text-xl font-semibold">Progress by module</h2>
          <ul className="mt-4 space-y-4">
            {progress.perModule.map((moduleProgress) => (
              <li key={moduleProgress.moduleSlug}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <Link
                    className="font-medium hover:underline"
                    href={`/lessons#module-${moduleProgress.moduleSlug}`}
                  >
                    {moduleProgress.moduleTitle}
                  </Link>
                  <span className="text-muted">
                    {moduleProgress.completed}/{moduleProgress.total}
                  </span>
                </div>
                <ProgressBar
                  value={moduleProgress.completed}
                  max={moduleProgress.total}
                  label={`${moduleProgress.moduleTitle} progress`}
                  className="mt-1.5"
                />
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-10">
          <section aria-label="Recent activity">
            <h2 className="text-xl font-semibold">Recent activity</h2>
            {progress.recent.length === 0 && quizAttemptCount === 0 ? (
              <p className="mt-2 text-sm leading-6 text-muted">
                Nothing here yet. Completed lessons and quiz attempts will
                show up as you learn.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {progress.recent.slice(0, 5).map((item) => (
                  <li key={item.lessonId} className="flex flex-wrap items-baseline gap-2">
                    <span className="text-success" aria-hidden="true">
                      ✓
                    </span>
                    <Link
                      className="font-medium hover:underline"
                      href={`/lessons/${item.moduleSlug}/${item.lessonSlug}`}
                    >
                      {item.lessonTitle}
                    </Link>
                    <span className="text-muted">
                      completed · {item.moduleTitle} ·{" "}
                      {new Date(item.completedAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
                {quizAttempts.slice(0, 3).map((attempt, index) => (
                  <li key={`${attempt.completedAt}-${index}`} className="flex flex-wrap items-baseline gap-2">
                    <span aria-hidden="true">?</span>
                    <span className="font-medium">
                      Quiz: {attempt.score}/{attempt.totalQuestions}
                    </span>
                    <span className="text-muted">
                      {new Date(attempt.completedAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Bookmarked lessons">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-semibold">Bookmarks</h2>
              <Link className="text-sm font-medium hover:underline" href="/bookmarks">
                See all →
              </Link>
            </div>
            {bookmarks.length === 0 ? (
              <p className="mt-2 text-sm leading-6 text-muted">
                No bookmarks yet. Use the bookmark button on any lesson to
                save it here.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {bookmarks.slice(0, 5).map((bookmark) => (
                  <li key={bookmark.lessonId} className="flex flex-wrap items-baseline gap-2">
                    <span className="text-warning" aria-hidden="true">
                      ★
                    </span>
                    <Link
                      className="font-medium hover:underline"
                      href={`/lessons/${bookmark.moduleSlug}/${bookmark.lessonSlug}`}
                    >
                      {bookmark.lessonTitle}
                    </Link>
                    <span className="text-muted">· {bookmark.moduleTitle}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Achievements">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-semibold">Achievements</h2>
              <Link className="text-sm font-medium hover:underline" href="/achievements">
                See all →
              </Link>
            </div>
            <p className="mt-2 text-sm text-muted">
              Earned {achievements.earnedCount} of {achievements.totalCount}.
            </p>
            {latestEarned.length === 0 ? (
              <p className="mt-2 text-sm leading-6 text-muted">
                No achievements yet. Complete a lesson or score a perfect
                quiz to earn your first one.
              </p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {latestEarned.map((achievement) => (
                  <li key={achievement.id}>
                    <Badge tone="success">
                      ✓ {achievement.title}
                      {achievement.earnedAt
                        ? ` · ${new Date(achievement.earnedAt).toLocaleDateString()}`
                        : ""}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PageContainer>
  );
}

import { cookies } from "next/headers";
import { CurriculumExplorer } from "@/components/curriculum-explorer";
import {
  Alert,
  ButtonLink,
  PageContainer,
  PageHeader,
  ProgressBar,
} from "@/components/ui";
import { findContinueTarget } from "@/lib/curriculum-view";
import { lessonDifficultyMap, staticModules } from "@/lib/curriculum-static";
import {
  listLessonsWithProgress,
  type ModuleSummaryWithProgress,
} from "@/lib/lessons";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { lessonsDb, sessionDb } from "@/lib/session-store";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the admin page).
export const instant = false;

export const metadata = { title: "Learn" };

/**
 * /lessons — the curriculum. Signed-in readers see real progress and
 * state filters; guests see the same outline. If the database cannot
 * be reached, the static curriculum is shown with a clear notice and
 * no progress flags.
 */
export default async function LessonsPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;

  let modules: ModuleSummaryWithProgress[];
  let signedIn = false;
  let databaseDown = false;
  try {
    const found = await getSessionFromCookie(sessionDb, cookieHeader);
    signedIn = found !== null;
    modules = await listLessonsWithProgress(
      lessonsDb,
      found ? found.user.id : null
    );
  } catch {
    databaseDown = true;
    modules = staticModules();
  }

  const totalLessons = modules.reduce(
    (total, courseModule) => total + courseModule.totalCount,
    0
  );
  const completedLessons = modules.reduce(
    (total, courseModule) => total + courseModule.completedCount,
    0
  );
  const continueTarget = signedIn ? findContinueTarget(modules) : null;

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Curriculum"
        title="Learn data structures and algorithms"
        description={`${modules.length} modules · ${totalLessons} lessons. Each lesson explains one idea, shows it in a step-through visualization, then gives you one coding problem and one short quiz.`}
      >
        {signedIn ? (
          <div className="mt-5 max-w-md">
            <p className="text-sm text-muted">
              You have completed {completedLessons} of {totalLessons} lessons
              ({totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100)}%).
            </p>
            <ProgressBar
              value={completedLessons}
              max={totalLessons}
              label="Overall course progress"
              className="mt-2"
            />
            {continueTarget ? (
              <p className="mt-4">
                <ButtonLink
                  href={`/lessons/${continueTarget.moduleSlug}/${continueTarget.lessonSlug}`}
                >
                  Continue: {continueTarget.lessonTitle} →
                </ButtonLink>
              </p>
            ) : (
              <p className="mt-4 text-sm font-medium text-success">
                ✓ You have completed every lesson.
              </p>
            )}
          </div>
        ) : (
          <p className="mt-5 flex flex-wrap gap-3">
            <ButtonLink href="/register">Create account to track progress</ButtonLink>
            <ButtonLink href="/login" variant="secondary">
              Sign in
            </ButtonLink>
          </p>
        )}
      </PageHeader>

      {databaseDown ? (
        <div className="mt-6">
          <Alert tone="warning" title="Live progress is unavailable">
            The database cannot be reached right now, so the curriculum is
            shown from the static outline. Lesson reading still works;
            progress and bookmarks will return when the database is back.
          </Alert>
        </div>
      ) : null}

      <div className="mt-8">
        <CurriculumExplorer
          modules={modules}
          signedIn={signedIn}
          difficultyByLesson={lessonDifficultyMap()}
        />
      </div>
    </PageContainer>
  );
}

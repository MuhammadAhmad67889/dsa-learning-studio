import { cookies } from "next/headers";
import Link from "next/link";
import { ArrayVisualizer } from "@/components/visualizations/array-visualizer";
import {
  Badge,
  ButtonLink,
  Card,
  PageContainer,
  ProgressBar,
} from "@/components/ui";
import {
  findContinueTarget,
  moduleState,
  moduleStateLabel,
} from "@/lib/curriculum-view";
import { staticModules } from "@/lib/curriculum-static";
import {
  listLessonsWithProgress,
  type ModuleSummaryWithProgress,
} from "@/lib/lessons";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { lessonsDb, sessionDb } from "@/lib/session-store";

// The homepage reads the session cookie so signed-in students get a
// real Continue Learning card; guests get the same page without it.
export const instant = false;

const JOURNEY = [
  {
    title: "Read",
    text: "Each lesson explains one idea in plain steps, with the key idea up front.",
  },
  {
    title: "Visualize",
    text: "Step through the algorithm move by move, with the current state explained.",
  },
  {
    title: "Practice",
    text: "Solve one coding problem per lesson in the workspace, with sample tests first.",
  },
  {
    title: "Check",
    text: "Answer a five-question quiz, scored on the server, with explanations.",
  },
];

export default async function Home() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;

  let modules: ModuleSummaryWithProgress[];
  let signedIn = false;
  try {
    const found = await getSessionFromCookie(sessionDb, cookieHeader);
    signedIn = found !== null;
    modules = await listLessonsWithProgress(
      lessonsDb,
      found ? found.user.id : null
    );
  } catch {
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
  const firstLesson = modules[0]?.lessons[0];

  return (
    <PageContainer>
      <section className="grid items-start gap-10 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold tracking-wide text-accent uppercase">
            Data structures &amp; algorithms, step by step
          </p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            Learn how the structures actually work.
          </h1>
          <p className="mt-4 max-w-prose text-lg leading-8 text-muted">
            Eight modules from arrays to dynamic programming. Every lesson
            explains one idea, shows it working in an interactive
            visualization, then tests it with a coding problem and a short
            quiz.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {continueTarget ? (
              <ButtonLink
                href={`/lessons/${continueTarget.moduleSlug}/${continueTarget.lessonSlug}`}
              >
                Continue: {continueTarget.lessonTitle} →
              </ButtonLink>
            ) : firstLesson ? (
              <ButtonLink
                href={`/lessons/${modules[0].slug}/${firstLesson.slug}`}
              >
                Start learning →
              </ButtonLink>
            ) : null}
            <ButtonLink href="/lessons" variant="secondary">
              Browse the curriculum
            </ButtonLink>
          </div>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Platform facts">
            <li>
              <Badge tone="accent">{modules.length} modules</Badge>
            </li>
            <li>
              <Badge tone="accent">{totalLessons} lessons</Badge>
            </li>
            <li>
              <Badge tone="accent">24 practice problems</Badge>
            </li>
            <li>
              <Badge tone="accent">24 quizzes · 120 questions</Badge>
            </li>
            <li>
              <Badge>Progress, bookmarks, and scores per account</Badge>
            </li>
          </ul>
          {signedIn ? (
            <div className="mt-6 max-w-md">
              <p className="text-sm text-muted">
                Your progress: {completedLessons} of {totalLessons} lessons
                completed.
              </p>
              <ProgressBar
                value={completedLessons}
                max={totalLessons}
                label="Your overall course progress"
                className="mt-2"
              />
            </div>
          ) : null}
        </div>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">
            Try a visualization
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            This is the real visualizer from Lesson 1.1, searching for the
            value 4. Press Play or step through it.
          </p>
          <div className="mt-4">
            <ArrayVisualizer
              config={{
                mode: "search",
                initialValues: [3, 1, 4, 1, 5],
                target: 4,
              }}
            />
          </div>
        </Card>
      </section>

      <section aria-label="How learning works" className="mt-14">
        <h2 className="text-2xl font-semibold tracking-tight">
          How each lesson works
        </h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {JOURNEY.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full p-5">
                <p className="font-mono text-sm font-semibold text-accent">
                  {index + 1}
                </p>
                <h3 className="mt-1 font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{step.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Curriculum" className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              The curriculum
            </h2>
            <p className="mt-1 text-muted">
              Eight modules, three lessons each, in the order they build on
              each other.
            </p>
          </div>
          <ButtonLink href="/lessons" variant="secondary">
            Open the full curriculum
          </ButtonLink>
        </div>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((courseModule) => {
            const state = moduleState(
              courseModule.completedCount,
              courseModule.totalCount
            );
            return (
              <li key={courseModule.slug}>
                <Link
                  href={`/lessons#module-${courseModule.slug}`}
                  className="block h-full rounded-card border border-border bg-surface p-5 shadow-card hover:bg-surface-muted"
                >
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Module {courseModule.order}
                  </p>
                  <h3 className="mt-1 font-semibold">{courseModule.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted">
                    {courseModule.description}
                  </p>
                  <p className="mt-3 text-sm text-muted">
                    {courseModule.totalCount} lessons
                    {signedIn
                      ? ` · ${courseModule.completedCount} completed · ${moduleStateLabel(state)}`
                      : ""}
                  </p>
                  {signedIn ? (
                    <ProgressBar
                      value={courseModule.completedCount}
                      max={courseModule.totalCount}
                      label={`${courseModule.title} progress`}
                      className="mt-2"
                    />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </PageContainer>
  );
}

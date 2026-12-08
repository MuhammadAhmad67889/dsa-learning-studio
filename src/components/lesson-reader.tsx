"use client";

import Link from "next/link";
import { useState } from "react";
import { apiRequest } from "@/lib/api-client";
import type { LessonDetail } from "@/lib/lessons";
import { LessonVisualizer } from "@/components/visualizations/lesson-visualizer";
import { QuizSection } from "@/components/quiz-section";
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  DifficultyBadge,
  buttonClasses,
} from "@/components/ui";

/**
 * The lesson reader: every explanation step readable in order, the
 * interactive visualization, the practice problem, the quiz, and the
 * finish actions (mark complete, bookmark, previous/next). Section
 * anchors in the side rail keep orientation on long lessons.
 */

const SECTIONS = [
  { id: "read", label: "Read" },
  { id: "visualize", label: "Visualize" },
  { id: "practice", label: "Practice" },
  { id: "quiz", label: "Quiz" },
  { id: "finish", label: "Finish" },
];

export function LessonReader({
  lesson,
  signedIn,
}: {
  lesson: LessonDetail;
  signedIn: boolean;
}) {
  const [completed, setCompleted] = useState(lesson.completed);
  const [bookmarked, setBookmarked] = useState(lesson.bookmarked);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<"success" | "danger">(
    "success"
  );

  async function handleToggleComplete() {
    setBusy(true);
    setMessage(null);
    const path = `/api/lessons/${lesson.module.slug}/${lesson.slug}/${completed ? "uncomplete" : "complete"}`;
    const result = await apiRequest<{ completed?: boolean }>(path, {
      method: "POST",
    });
    setBusy(false);
    if (!result.ok) {
      setMessageTone("danger");
      setMessage(result.error ?? "Could not update your progress.");
      return;
    }
    setCompleted(!completed);
    setMessageTone("success");
    setMessage(completed ? "Marked as not completed." : "Marked as completed.");
  }

  async function handleToggleBookmark() {
    setBusy(true);
    setMessage(null);
    const result = await apiRequest<{ bookmarked?: boolean }>(
      `/api/lessons/${lesson.module.slug}/${lesson.slug}/bookmark`,
      { method: "POST" }
    );
    setBusy(false);
    if (!result.ok) {
      setMessageTone("danger");
      setMessage(result.error ?? "Could not update your bookmark.");
      return;
    }
    const next = result.data?.bookmarked ?? !bookmarked;
    setBookmarked(next);
    setMessageTone("success");
    setMessage(next ? "Bookmarked. Find it under Bookmarks." : "Bookmark removed.");
  }

  const visibleSections = SECTIONS.filter((section) => {
    if (section.id === "visualize") {
      return lesson.visualization !== null;
    }
    if (section.id === "practice") {
      return lesson.problem !== null;
    }
    return true;
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[11rem_minmax(0,1fr)]">
      <nav aria-label="Lesson sections" className="lg:sticky lg:top-24 lg:self-start">
        <ul className="flex flex-wrap gap-1 lg:flex-col">
          {visibleSections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="inline-flex min-h-11 items-center rounded-control px-3 py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-foreground lg:flex"
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-4 hidden flex-col gap-2 lg:flex">
          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            disabled={busy}
            aria-pressed={bookmarked}
            className={buttonClasses("secondary")}
          >
            {bookmarked ? "★ Bookmarked" : "☆ Bookmark"}
          </button>
          <Link
            href={`/lessons#module-${lesson.module.slug}`}
            className={buttonClasses("ghost")}
          >
            ← {lesson.module.title}
          </Link>
        </div>
      </nav>

      <div className="min-w-0 space-y-10">
        <section id="read" aria-label="Explanation" className="scroll-mt-24">
          <div className="rounded-card border border-accent bg-accent-soft px-5 py-4">
            <p className="text-xs font-semibold tracking-wide text-accent-soft-foreground uppercase">
              Key idea
            </p>
            <p className="mt-1 leading-7 text-accent-soft-foreground">
              {lesson.description}
            </p>
          </div>

          {lesson.steps.length === 0 ? (
            <p className="mt-6 text-muted">
              This lesson has no written steps yet.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {lesson.steps.map((step, index) => (
                <Card key={step.title} className="p-5 sm:p-6">
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Step {index + 1} of {lesson.steps.length}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold">{step.title}</h2>
                  <div className="max-w-prose">
                    {step.paragraphs.map((paragraph, paragraphIndex) => (
                      <p
                        key={paragraphIndex}
                        className="mt-3 leading-7 text-foreground"
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {lesson.visualization ? (
          <section id="visualize" aria-label="Visualization" className="scroll-mt-24">
            <Card className="p-5 sm:p-6">
              <h2 className="text-xl font-semibold">See it work</h2>
              <p className="mt-1 max-w-prose text-sm leading-6 text-muted">
                Step through the visualization one move at a time, or press
                Play and watch it run. The explanation under the picture
                always matches the current step, and the arrow keys step
                forward and back when the controls are focused.
              </p>
              <div className="mt-5 overflow-x-auto">
                <LessonVisualizer config={lesson.visualization} />
              </div>
            </Card>
          </section>
        ) : null}

        {lesson.problem ? (
          <section id="practice" aria-label="Practice problem" className="scroll-mt-24">
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold">
                  Practice: {lesson.problem.title}
                </h2>
                <DifficultyBadge difficulty={lesson.problem.difficulty} />
                <Badge>{lesson.problem.language}</Badge>
              </div>
              <p className="mt-3 max-w-prose leading-7 text-foreground">
                {lesson.problem.description}
              </p>
              <h3 className="mt-6 font-semibold">Examples</h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {lesson.problem.visibleTestCases.map((testCase) => (
                  <li
                    key={testCase.order}
                    className="rounded-control bg-surface-muted p-3 text-sm"
                  >
                    <p>
                      <span className="font-semibold">Input:</span>{" "}
                      <code className="font-mono break-all">{testCase.input}</code>
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold">Expected output:</span>{" "}
                      <code className="font-mono break-all">
                        {testCase.expectedOutput}
                      </code>
                    </p>
                  </li>
                ))}
              </ul>
              <h3 className="mt-6 font-semibold">Starter code</h3>
              <pre className="mt-2 overflow-x-auto rounded-control bg-code-background p-4 font-mono text-sm leading-6 text-code-foreground">
                {lesson.problem.starterCode}
              </pre>
              <p className="mt-5">
                <ButtonLink href={`/problems/${lesson.problem.slug}`}>
                  Open the coding workspace →
                </ButtonLink>
              </p>
            </Card>
          </section>
        ) : null}

        <section id="quiz" aria-label="Knowledge check" className="scroll-mt-24">
          <QuizSection moduleSlug={lesson.module.slug} lessonSlug={lesson.slug} />
        </section>

        <section id="finish" aria-label="Finish this lesson" className="scroll-mt-24">
          <Card className="p-5 sm:p-6">
            <h2 className="text-xl font-semibold">Finish this lesson</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              {completed
                ? "You have completed this lesson. You can mark it incomplete if you want to revisit it."
                : "When you have read the steps and tried the practice problem, mark the lesson complete."}
              {lesson.quizQuestionCount > 0
                ? ` The quiz above has ${lesson.quizQuestionCount} questions, scored on the server.`
                : ""}
            </p>
            {signedIn ? (
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleToggleComplete()}
                  disabled={busy}
                  aria-pressed={completed}
                  className={buttonClasses(completed ? "secondary" : "primary")}
                >
                  {completed
                    ? "✓ Completed — mark incomplete"
                    : "Mark as completed"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleBookmark()}
                  disabled={busy}
                  aria-pressed={bookmarked}
                  className={buttonClasses("secondary")}
                >
                  {bookmarked ? "★ Bookmarked — remove" : "☆ Bookmark this lesson"}
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <ButtonLink href="/login">Sign in to track progress</ButtonLink>
                <ButtonLink href="/register" variant="secondary">
                  Create account
                </ButtonLink>
              </div>
            )}
            {message ? (
              <div className="mt-4">
                <Alert tone={messageTone}>{message}</Alert>
              </div>
            ) : null}
          </Card>

          <nav
            aria-label="Lesson navigation"
            className="mt-6 grid gap-3 sm:grid-cols-2"
          >
            {lesson.prevLesson ? (
              <Link
                href={`/lessons/${lesson.prevLesson.moduleSlug}/${lesson.prevLesson.lessonSlug}`}
                className="rounded-card border border-border bg-surface p-4 shadow-card hover:bg-surface-muted"
              >
                <span className="text-xs font-semibold tracking-wide text-muted uppercase">
                  ← Previous lesson
                </span>
                <span className="mt-1 block font-medium">
                  {lesson.prevLesson.title}
                </span>
              </Link>
            ) : (
              <Link
                href={`/lessons#module-${lesson.module.slug}`}
                className="rounded-card border border-border bg-surface p-4 shadow-card hover:bg-surface-muted"
              >
                <span className="text-xs font-semibold tracking-wide text-muted uppercase">
                  ← Back to module
                </span>
                <span className="mt-1 block font-medium">
                  {lesson.module.title}
                </span>
              </Link>
            )}
            {lesson.nextLesson ? (
              <Link
                href={`/lessons/${lesson.nextLesson.moduleSlug}/${lesson.nextLesson.lessonSlug}`}
                className="rounded-card border border-border bg-surface p-4 text-right shadow-card hover:bg-surface-muted"
              >
                <span className="text-xs font-semibold tracking-wide text-muted uppercase">
                  Next lesson →
                </span>
                <span className="mt-1 block font-medium">
                  {lesson.nextLesson.title}
                </span>
              </Link>
            ) : (
              <div className="rounded-card border border-success bg-success-soft p-4 text-right">
                <span className="text-xs font-semibold tracking-wide text-success-soft-foreground uppercase">
                  Course complete
                </span>
                <span className="mt-1 block font-medium text-success-soft-foreground">
                  This is the last lesson of the course.
                </span>
              </div>
            )}
          </nav>
        </section>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { apiRequest } from "@/lib/api-client";
import type { LessonDetail } from "@/lib/lessons";
import { LessonVisualizer } from "@/components/visualizations/lesson-visualizer";
import { QuizSection } from "@/components/quiz-section";

/**
 * The lesson reader: explanation steps one at a time, the interactive
 * visualization, the practice problem (statement, starter code, visible
 * examples), and the mark-complete / bookmark buttons, which call the
 * API and update from the response.
 */
export function LessonReader({ lesson }: { lesson: LessonDetail }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState(lesson.completed);
  const [bookmarked, setBookmarked] = useState(lesson.bookmarked);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const step = lesson.steps[stepIndex];
  const totalSteps = lesson.steps.length;

  async function handleToggleComplete() {
    setBusy(true);
    setMessage(null);
    const path = `/api/lessons/${lesson.module.slug}/${lesson.slug}/${completed ? "uncomplete" : "complete"}`;
    const result = await apiRequest<{ completed?: boolean }>(path, { method: "POST" });
    setBusy(false);
    if (!result.ok) {
      setMessage(result.error ?? "Could not update your progress.");
      return;
    }
    setCompleted(!completed);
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
      setMessage(result.error ?? "Could not update your bookmark.");
      return;
    }
    setBookmarked(result.data?.bookmarked ?? !bookmarked);
  }

  return (
    <div className="space-y-10">
      <section aria-label="Explanation">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Steps">
          {lesson.steps.map((item, index) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setStepIndex(index)}
              aria-pressed={index === stepIndex}
              className={`rounded-full border px-3 py-1 text-sm ${
                index === stepIndex
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : index < stepIndex
                    ? "border-emerald-500 text-emerald-700 dark:text-emerald-400"
                    : "border-zinc-300 dark:border-zinc-700"
              }`}
            >
              {index + 1}. {item.title}
            </button>
          ))}
        </div>
        {step ? (
          <article className="mt-6 rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-xl font-semibold">{step.title}</h2>
            {step.paragraphs.map((paragraph, index) => (
              <p key={index} className="mt-3 leading-7 text-zinc-700 dark:text-zinc-300">
                {paragraph}
              </p>
            ))}
            <div className="mt-6 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                disabled={stepIndex === 0}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 dark:border-zinc-700"
              >
                ← Previous step
              </button>
              <span className="text-sm text-zinc-500">
                Step {stepIndex + 1} of {totalSteps}
              </span>
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(totalSteps - 1, i + 1))}
                disabled={stepIndex === totalSteps - 1}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 dark:border-zinc-700"
              >
                Next step →
              </button>
            </div>
          </article>
        ) : (
          <p className="mt-6 text-zinc-600 dark:text-zinc-400">
            This lesson has no written steps yet.
          </p>
        )}
      </section>

      {lesson.visualization ? (
        <section aria-label="Visualization" className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold">See it work</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Step through the visualization below. Use Play to watch it run, or step one move at a time.
          </p>
          <div className="mt-4">
            <LessonVisualizer config={lesson.visualization} />
          </div>
        </section>
      ) : null}

      {lesson.problem ? (
        <section aria-label="Practice problem" className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold">
            Practice problem: {lesson.problem.title}
          </h2>
          <p className="mt-1 text-sm font-medium text-zinc-500">
            Difficulty: {lesson.problem.difficulty} · {lesson.problem.language}
          </p>
          <p className="mt-3 leading-7 text-zinc-700 dark:text-zinc-300">
            {lesson.problem.description}
          </p>
          <h3 className="mt-5 font-semibold">Starter code</h3>
          <pre className="mt-2 overflow-x-auto rounded-md bg-zinc-950 p-4 text-sm leading-6 text-zinc-100">
            {lesson.problem.starterCode}
          </pre>
          <h3 className="mt-5 font-semibold">Examples</h3>
          <ul className="mt-2 space-y-2">
            {lesson.problem.visibleTestCases.map((testCase) => (
              <li key={testCase.order} className="rounded-md bg-zinc-50 p-3 text-sm dark:bg-zinc-800">
                <p>
                  <span className="font-semibold">Input:</span>{" "}
                  <code>{testCase.input}</code>
                </p>
                <p className="mt-1">
                  <span className="font-semibold">Expected output:</span>{" "}
                  <code>{testCase.expectedOutput}</code>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-5">
            <Link
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
              href={`/problems/${lesson.problem.slug}`}
            >
              Open the coding workspace →
            </Link>
          </p>
        </section>
      ) : null}

      <QuizSection moduleSlug={lesson.module.slug} lessonSlug={lesson.slug} />

      <section aria-label="Your progress" className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold">Your progress</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {lesson.quizQuestionCount > 0
            ? `This lesson has a ${lesson.quizQuestionCount}-question quiz, scored on the server.`
            : "This lesson has no quiz."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleToggleComplete}
            disabled={busy}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {completed ? "✓ Completed — mark incomplete" : "Mark as completed"}
          </button>
          <button
            type="button"
            onClick={handleToggleBookmark}
            disabled={busy}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
          >
            {bookmarked ? "★ Bookmarked — remove bookmark" : "☆ Bookmark this lesson"}
          </button>
        </div>
        {message ? <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">{message}</p> : null}
      </section>

      <nav className="flex items-center justify-between gap-4 text-sm">
        {lesson.prevLesson ? (
          <Link
            className="underline underline-offset-2"
            href={`/lessons/${lesson.prevLesson.moduleSlug}/${lesson.prevLesson.lessonSlug}`}
          >
            ← {lesson.prevLesson.title}
          </Link>
        ) : (
          <span />
        )}
        {lesson.nextLesson ? (
          <Link
            className="underline underline-offset-2"
            href={`/lessons/${lesson.nextLesson.moduleSlug}/${lesson.nextLesson.lessonSlug}`}
          >
            {lesson.nextLesson.title} →
          </Link>
        ) : (
          <span className="text-zinc-500">Last lesson of the course</span>
        )}
      </nav>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  filterModules,
  moduleState,
  moduleStateLabel,
  type LessonFilter,
} from "@/lib/curriculum-view";
import type { ModuleSummaryWithProgress } from "@/lib/lessons";
import {
  Badge,
  Card,
  DifficultyBadge,
  EmptyState,
  ProgressBar,
  buttonClasses,
} from "./ui";

/**
 * Curriculum discovery: search plus a lesson-state filter over the
 * real module/lesson data. Lesson rows are large touch targets, and
 * completed / bookmarked states are words and symbols, not color
 * alone. Difficulty shown is the lesson's practice-problem difficulty.
 */

const FILTERS: { id: LessonFilter; label: string }[] = [
  { id: "all", label: "All lessons" },
  { id: "completed", label: "Completed" },
  { id: "not-started", label: "Not started" },
  { id: "bookmarked", label: "Bookmarked" },
];

export function CurriculumExplorer({
  modules,
  signedIn,
  difficultyByLesson,
}: {
  modules: ModuleSummaryWithProgress[];
  signedIn: boolean;
  /** Practice-problem difficulty per lesson slug, from the server. */
  difficultyByLesson: Record<string, string>;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<LessonFilter>("all");

  const visible = useMemo(
    () => filterModules(modules, query, filter),
    [modules, query, filter]
  );
  const visibleLessonCount = visible.reduce(
    (total, courseModule) => total + courseModule.lessons.length,
    0
  );

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="curriculum-search" className="text-sm font-medium">
            Search lessons
          </label>
          <input
            id="curriculum-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try “binary search” or “hash”"
            className="mt-1 min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-foreground placeholder:text-faint"
          />
        </div>
        {signedIn ? (
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label="Filter by lesson state"
          >
            {FILTERS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                aria-pressed={filter === option.id}
                className={
                  filter === option.id
                    ? buttonClasses("primary")
                    : buttonClasses("secondary")
                }
              >
                {option.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <p className="mt-3 text-sm text-muted" role="status">
        {visibleLessonCount === 0
          ? "No lessons match."
          : `Showing ${visibleLessonCount} ${visibleLessonCount === 1 ? "lesson" : "lessons"} in ${visible.length} ${visible.length === 1 ? "module" : "modules"}.`}
      </p>

      {visible.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No lessons match that search"
            description="Try a shorter word, or clear the search and filter to see the full curriculum again."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
                className={buttonClasses("primary")}
              >
                Clear search and filter
              </button>
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {visible.map((courseModule) => {
            const state = moduleState(
              courseModule.completedCount,
              courseModule.totalCount
            );
            return (
              <Card
                key={courseModule.slug}
                className="scroll-mt-24 p-5 sm:p-6"
              >
                <div id={`module-${courseModule.slug}`} className="scroll-mt-24">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-2xl">
                      <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                        Module {courseModule.order} of {modules.length}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold">
                        {courseModule.title}
                      </h2>
                      <p className="mt-1 text-sm leading-6 text-muted">
                        {courseModule.description}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      {signedIn ? (
                        <Badge
                          tone={
                            state === "completed"
                              ? "success"
                              : state === "in-progress"
                                ? "accent"
                                : "neutral"
                          }
                        >
                          {moduleStateLabel(state)}
                        </Badge>
                      ) : null}
                      <span className="text-sm text-muted">
                        {signedIn
                          ? `${courseModule.completedCount}/${courseModule.totalCount} done`
                          : `${courseModule.totalCount} lessons`}
                      </span>
                    </div>
                  </div>
                  {signedIn ? (
                    <ProgressBar
                      value={courseModule.completedCount}
                      max={courseModule.totalCount}
                      label={`${courseModule.title} progress`}
                      className="mt-4"
                    />
                  ) : null}
                  <ul className="mt-4 divide-y divide-border">
                    {courseModule.lessons.map((lesson) => {
                      const difficulty = difficultyByLesson[lesson.slug] ?? null;
                      return (
                        <li key={lesson.slug}>
                          <Link
                            href={`/lessons/${courseModule.slug}/${lesson.slug}`}
                            className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-control px-2 py-3 hover:bg-surface-muted"
                          >
                            <span
                              aria-hidden="true"
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                                lesson.completed
                                  ? "border-success bg-success text-white"
                                  : "border-border-strong text-transparent"
                              }`}
                            >
                              ✓
                            </span>
                            <span className="font-mono text-sm text-muted">
                              {courseModule.order}.{lesson.order}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium">
                                {lesson.title}
                                {lesson.completed ? (
                                  <span className="sr-only"> (completed)</span>
                                ) : null}
                                {lesson.bookmarked ? (
                                  <span className="sr-only"> (bookmarked)</span>
                                ) : null}
                              </span>
                              <span className="block truncate text-sm text-muted">
                                {lesson.description}
                              </span>
                            </span>
                            {lesson.bookmarked ? (
                              <span className="text-warning" aria-hidden="true">
                                ★
                              </span>
                            ) : null}
                            {difficulty ? (
                              <DifficultyBadge difficulty={difficulty} />
                            ) : null}
                            <span className="shrink-0 text-sm text-muted">
                              {lesson.durationMinutes} min
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  filterPracticeProblems,
  type PracticeProblem,
} from "@/lib/curriculum-view";
import { Badge, Card, DifficultyBadge, EmptyState, buttonClasses } from "./ui";

/**
 * Practice hub filters: search, difficulty, and topic (module). All
 * three come from real problem metadata. Solved marks come from
 * persisted accepted submissions, passed in by the server page.
 */
export function PracticeExplorer({
  problems,
  signedIn,
}: {
  problems: PracticeProblem[];
  signedIn: boolean;
}) {
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("all");
  const [moduleSlug, setModuleSlug] = useState("all");

  const difficulties = useMemo(
    () => Array.from(new Set(problems.map((problem) => problem.difficulty))),
    [problems]
  );
  const topics = useMemo(() => {
    const seen = new Map<string, string>();
    for (const problem of problems) {
      seen.set(problem.moduleSlug, problem.moduleTitle);
    }
    return Array.from(seen, ([slug, title]) => ({ slug, title }));
  }, [problems]);

  const visible = useMemo(
    () => filterPracticeProblems(problems, query, difficulty, moduleSlug),
    [problems, query, difficulty, moduleSlug]
  );
  const solvedCount = problems.filter((problem) => problem.solved).length;

  const selectClasses =
    "mt-1 min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-foreground";

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="practice-search" className="text-sm font-medium">
            Search problems
          </label>
          <input
            id="practice-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try “two sum” or “tree”"
            className="mt-1 min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-foreground placeholder:text-faint"
          />
        </div>
        <div>
          <label htmlFor="practice-difficulty" className="text-sm font-medium">
            Difficulty
          </label>
          <select
            id="practice-difficulty"
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value)}
            className={selectClasses}
          >
            <option value="all">All difficulties</option>
            {difficulties.map((value) => (
              <option key={value} value={value}>
                {value[0].toUpperCase() + value.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="practice-topic" className="text-sm font-medium">
            Topic
          </label>
          <select
            id="practice-topic"
            value={moduleSlug}
            onChange={(event) => setModuleSlug(event.target.value)}
            className={selectClasses}
          >
            <option value="all">All topics</option>
            {topics.map((topic) => (
              <option key={topic.slug} value={topic.slug}>
                {topic.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-3 text-sm text-muted" role="status">
        Showing {visible.length} of {problems.length} problems.
        {signedIn
          ? ` You have solved ${solvedCount} of ${problems.length}.`
          : " You can run sample tests as a guest; sign in to save progress."}
      </p>

      {visible.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No problems match those filters"
            description="Try clearing the search or choosing a different difficulty or topic."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setDifficulty("all");
                  setModuleSlug("all");
                }}
                className={buttonClasses("primary")}
              >
                Clear filters
              </button>
            }
          />
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {visible.map((problem) => (
            <li key={problem.slug}>
              <Card className="flex h-full flex-col p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <DifficultyBadge difficulty={problem.difficulty} />
                  <Badge>{problem.moduleTitle}</Badge>
                  {problem.solved ? (
                    <Badge tone="success">✓ Solved</Badge>
                  ) : null}
                </div>
                <h2 className="mt-3 text-lg font-semibold">
                  <Link
                    href={`/problems/${problem.slug}`}
                    className="hover:underline"
                  >
                    {problem.title}
                  </Link>
                </h2>
                <p className="mt-1 flex-1 text-sm leading-6 text-muted">
                  {problem.description}
                </p>
                <p className="mt-3 text-sm text-muted">
                  From{" "}
                  <Link
                    href={`/lessons/${problem.moduleSlug}/${problem.lessonSlug}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {problem.lessonTitle}
                  </Link>
                </p>
                <p className="mt-4">
                  <Link
                    href={`/problems/${problem.slug}`}
                    className={buttonClasses(
                      problem.solved ? "secondary" : "primary"
                    )}
                  >
                    {problem.solved ? "Practice again" : "Solve problem"} →
                  </Link>
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

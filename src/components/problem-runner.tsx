"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import type { ProblemDetail } from "@/lib/problems";

/**
 * The coding workspace: an editor, Run (visible tests only) and Submit
 * (all tests, recorded), per-case results, and the student's submission
 * history for this problem. Every button calls the real API; nothing
 * here pretends to run code in the browser.
 */

interface CaseResultView {
  order: number;
  isHidden: boolean;
  passed: boolean;
  input?: string;
  expectedOutput?: string;
  actualOutput?: string;
  error?: string;
}

interface RunView {
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  results: CaseResultView[];
}

interface SubmitView extends RunView {
  submissionId: string;
  status: string;
}

interface SubmissionView {
  id: string;
  status: string;
  language: string;
  runtimeMs: number | null;
  createdAt: string;
  code: string;
}

/** Builds a Python starting point from the JavaScript starter code, so
 * the student keeps the same function shape in either language. The
 * runner calls a function named solve() in Python. */
export function pythonStarterFrom(jsStarter: string): string {
  const match = /function\s+\w+\s*\(([^)]*)\)/.exec(jsStarter);
  const params = match ? match[1].trim() : "";
  return [
    "# Define a function named solve with the same inputs as the",
    "# JavaScript version, and return the answer.",
    "",
    `def solve(${params}):`,
    "    # Write your solution here.",
    "    pass",
    "",
  ].join("\n");
}

const STATUS_LABELS: Record<string, string> = {
  PASSED: "Passed",
  FAILED: "Failed",
  ERROR: "Error",
  TIMEOUT: "Timed out",
  PENDING: "Pending",
  RUNNING: "Running",
};

function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function ProblemRunner({
  problem,
  signedIn,
}: {
  problem: ProblemDetail;
  signedIn: boolean;
}) {
  const [codeByLanguage, setCodeByLanguage] = useState<
    Record<string, string>
  >({
    javascript: problem.starterCode,
    python: pythonStarterFrom(problem.starterCode),
  });
  const [language, setLanguage] = useState<"javascript" | "python">(
    problem.language === "python" ? "python" : "javascript"
  );
  const code = codeByLanguage[language];
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<RunView | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitView | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionView[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  const gutterRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const lineCount = code.split("\n").length;

  async function fetchHistory(): Promise<SubmissionView[]> {
    const result = await apiRequest<{
      submissions?: SubmissionView[];
    }>(`/api/problems/${problem.slug}/submissions`, { method: "GET" });
    return result.ok ? (result.data?.submissions ?? []) : [];
  }

  async function loadHistory() {
    const items = await fetchHistory();
    setSubmissions(items);
    setHistoryLoaded(true);
  }

  useEffect(() => {
    if (!signedIn) {
      return;
    }
    // Load history once, when the page opens.
    let cancelled = false;
    void (async () => {
      const items = await fetchHistory();
      if (!cancelled) {
        setSubmissions(items);
        setHistoryLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  function handleEditorScroll() {
    if (gutterRef.current && editorRef.current) {
      gutterRef.current.scrollTop = editorRef.current.scrollTop;
    }
  }

  function handleEditorKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) {
    // Tab inserts two spaces instead of moving focus away.
    if (event.key !== "Tab") {
      return;
    }
    event.preventDefault();
    const editor = editorRef.current;
    if (!editor) {
      return;
    }
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const next =
      code.slice(0, start) + "  " + code.slice(end);
    setCodeByLanguage((current) => ({ ...current, [language]: next }));
    // Restore the caret after the inserted spaces.
    requestAnimationFrame(() => {
      editor.selectionStart = start + 2;
      editor.selectionEnd = start + 2;
    });
  }

  function handleLanguageChange(next: "javascript" | "python") {
    setLanguage(next);
    setRunResult(null);
    setSubmitResult(null);
    setMessage(null);
  }

  async function handleRun() {
    setBusy("run");
    setMessage(null);
    setSubmitResult(null);
    const result = await apiRequest<{ run?: RunView }>(
      `/api/problems/${problem.slug}/run`,
      { method: "POST", body: { code, language } }
    );
    setBusy(null);
    if (!result.ok) {
      setMessage(result.error ?? "The run failed. Please try again.");
      return;
    }
    setRunResult(result.data?.run ?? null);
  }

  async function handleSubmit() {
    setBusy("submit");
    setMessage(null);
    setRunResult(null);
    const result = await apiRequest<{ submission?: SubmitView }>(
      `/api/problems/${problem.slug}/submit`,
      { method: "POST", body: { code, language } }
    );
    setBusy(null);
    if (!result.ok) {
      setMessage(result.error ?? "The submission failed. Please try again.");
      return;
    }
    setSubmitResult(result.data?.submission ?? null);
    await loadHistory();
  }

  const latest = submitResult ?? runResult;

  return (
    <div className="space-y-8">
      <section
        aria-label="Demo-grade execution notice"
        className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
      >
        <p className="font-semibold">
          Demo-grade execution — not production isolation
        </p>
        <p className="mt-1">
          Your code runs on this server, not in a sandbox: each run gets at
          most {Math.round(problem.timeLimitMs / 1000)} seconds, 64 KB of
          output, and its working files are deleted afterwards. It has no
          network isolation, so do not run code you do not trust here. That
          is enough for learning, but it is not the isolation a production
          platform needs — that is why the production path runs code on a
          separate Judge0 server instead.
        </p>
      </section>

      {!signedIn ? (
        <p className="rounded-lg border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
          <Link className="underline underline-offset-2" href="/login">
            Sign in
          </Link>{" "}
          to run code and keep a submission history.
        </p>
      ) : null}

      <section aria-label="Problem statement">
        <p className="text-sm font-medium text-zinc-500">
          {problem.module.title} · {problem.lesson.title} · Difficulty:{" "}
          {problem.difficulty}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          {problem.title}
        </h1>
        <p className="mt-3 leading-7 text-zinc-700 dark:text-zinc-300">
          {problem.description}
        </p>
        <h2 className="mt-6 font-semibold">Examples</h2>
        <ul className="mt-2 space-y-2">
          {problem.visibleTestCases.map((testCase) => (
            <li
              key={testCase.order}
              className="rounded-md bg-zinc-50 p-3 text-sm dark:bg-zinc-800"
            >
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
      </section>

      <section aria-label="Code editor">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium" htmlFor="language">
            Language
          </label>
          <select
            id="language"
            value={language}
            onChange={(event) =>
              handleLanguageChange(
                event.target.value as "javascript" | "python"
              )
            }
            className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="javascript">JavaScript</option>
            <option value="python">Python</option>
          </select>
          <span className="text-sm text-zinc-500">
            {language === "python"
              ? "Your code must define a function named solve(...)."
              : "Your code must export a function (module.exports = yourFunction)."}
          </span>
        </div>

        <div className="mt-3 flex overflow-hidden rounded-md border border-zinc-300 dark:border-zinc-700">
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="w-12 shrink-0 overflow-hidden bg-zinc-100 py-3 text-right text-sm leading-6 text-zinc-400 select-none dark:bg-zinc-800 dark:text-zinc-500"
          >
            {Array.from({ length: lineCount }, (_, index) => (
              <div key={index + 1} className="pr-3">
                {index + 1}
              </div>
            ))}
          </div>
          <textarea
            ref={editorRef}
            value={code}
            onChange={(event) =>
              setCodeByLanguage((current) => ({
                ...current,
                [language]: event.target.value,
              }))
            }
            onScroll={handleEditorScroll}
            onKeyDown={handleEditorKeyDown}
            spellCheck={false}
            rows={14}
            aria-label="Your code"
            className="w-full resize-y overflow-auto bg-white px-3 py-3 font-mono text-sm leading-6 whitespace-pre text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleRun}
            disabled={busy !== null}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
          >
            {busy === "run" ? "Running…" : "Run (visible tests)"}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={busy !== null}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {busy === "submit" ? "Submitting…" : "Submit (all tests)"}
          </button>
          <button
            type="button"
            onClick={() =>
              setCodeByLanguage((current) => ({
                ...current,
                [language]:
                  language === "python"
                    ? pythonStarterFrom(problem.starterCode)
                    : problem.starterCode,
              }))
            }
            disabled={busy !== null}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
          >
            Reset code
          </button>
        </div>

        {message ? (
          <p className="mt-3 text-sm text-red-700 dark:text-red-400">
            {message}
          </p>
        ) : null}
      </section>

      {latest ? (
        <section aria-label="Results">
          <h2 className="text-lg font-semibold">
            {submitResult
              ? `Submission: ${statusLabel(submitResult.status)}`
              : "Run results"}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {latest.passedCount} of {latest.totalCount} test cases passed ·{" "}
            {latest.runtimeMs} ms total
            {submitResult
              ? " · Hidden test cases show pass or fail only — their inputs and expected outputs stay on the server."
              : " · Visible test cases only. Submit to check the hidden ones."}
          </p>
          <ul className="mt-3 space-y-2">
            {latest.results.map((result) => (
              <li
                key={result.order}
                className={`rounded-md border p-3 text-sm ${
                  result.passed
                    ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950"
                    : "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950"
                }`}
              >
                <p className="font-semibold">
                  {result.passed ? "✓ Passed" : "✗ Failed"} —{" "}
                  {result.isHidden
                    ? `Hidden test case ${result.order}`
                    : `Test case ${result.order}`}
                </p>
                {!result.isHidden && result.input !== undefined ? (
                  <>
                    <p className="mt-1">
                      <span className="font-semibold">Input:</span>{" "}
                      <code>{result.input}</code>
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold">Expected:</span>{" "}
                      <code>{result.expectedOutput}</code>
                    </p>
                    {result.actualOutput !== undefined ? (
                      <p className="mt-1">
                        <span className="font-semibold">Got:</span>{" "}
                        <code>{result.actualOutput}</code>
                      </p>
                    ) : null}
                  </>
                ) : null}
                {result.error ? (
                  <p className="mt-1 text-zinc-700 dark:text-zinc-300">
                    {result.error}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {signedIn ? (
        <section aria-label="Submission history">
          <h2 className="text-lg font-semibold">Your submissions</h2>
          {!historyLoaded ? (
            <p className="mt-2 text-sm text-zinc-500">Loading…</p>
          ) : submissions.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              No submissions yet. Your first submit will appear here.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {submissions.map((submission) => (
                <li
                  key={submission.id}
                  className="rounded-md border border-zinc-200 bg-white p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-semibold">
                      {statusLabel(submission.status)}
                    </span>
                    <span className="text-zinc-500">{submission.language}</span>
                    <span className="text-zinc-500">
                      {submission.runtimeMs ?? "?"} ms
                    </span>
                    <span className="text-zinc-500">
                      {new Date(submission.createdAt).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCode(
                          expandedCode === submission.id
                            ? null
                            : submission.id
                        )
                      }
                      className="ml-auto underline underline-offset-2"
                    >
                      {expandedCode === submission.id
                        ? "Hide code"
                        : "View code"}
                    </button>
                  </div>
                  {expandedCode === submission.id ? (
                    <pre className="mt-3 overflow-x-auto rounded-md bg-zinc-950 p-3 text-xs leading-5 text-zinc-100">
                      {submission.code}
                    </pre>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <nav className="text-sm">
        <Link
          className="underline underline-offset-2"
          href={`/lessons/${problem.module.slug}/${problem.lesson.slug}`}
        >
          ← Back to the lesson: {problem.lesson.title}
        </Link>
      </nav>
    </div>
  );
}

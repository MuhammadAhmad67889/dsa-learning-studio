"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import type { ProblemDetail } from "@/lib/problems";
import {
  Alert,
  Badge,
  Card,
  DifficultyBadge,
  buttonClasses,
} from "@/components/ui";

/**
 * The coding workspace: problem statement beside the editor on wide
 * screens (drag or arrow-key the divider), stacked on mobile. Run
 * checks the visible tests; Submit checks all tests and records the
 * submission. Drafts are kept in this browser only, per problem and
 * language, and Reset always returns to the starter code.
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

function draftKey(slug: string, language: string): string {
  return `dsa-draft:${slug}:${language}`;
}

export function ProblemRunner({
  problem,
  signedIn,
}: {
  problem: ProblemDetail;
  signedIn: boolean;
}) {
  const starters: Record<string, string> = {
    javascript: problem.starterCode,
    python: pythonStarterFrom(problem.starterCode),
  };
  const [codeByLanguage, setCodeByLanguage] = useState<
    Record<string, string>
  >(starters);
  const [language, setLanguage] = useState<"javascript" | "python">(
    problem.language === "python" ? "python" : "javascript"
  );
  const code = codeByLanguage[language];
  const edited = code !== starters[language];
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<RunView | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitView | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionView[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [splitPercent, setSplitPercent] = useState(42);

  const gutterRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);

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

  // Restore a saved draft for this problem, if one exists in this
  // browser. Drafts never leave the device.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // Yield once so restoring a draft never blocks first paint.
      await Promise.resolve();
      if (cancelled) {
        return;
      }
      try {
        const restored: Record<string, string> = {};
        for (const lang of ["javascript", "python"]) {
          const saved = window.localStorage.getItem(
            draftKey(problem.slug, lang)
          );
          if (saved !== null) {
            restored[lang] = saved;
          }
        }
        if (Object.keys(restored).length > 0) {
          setCodeByLanguage((current) => ({ ...current, ...restored }));
        }
      } catch {
        // Storage unavailable; the starter code is already in place.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [problem.slug]);

  function updateCode(next: string) {
    setCodeByLanguage((current) => ({ ...current, [language]: next }));
    try {
      if (next === starters[language]) {
        window.localStorage.removeItem(draftKey(problem.slug, language));
      } else {
        window.localStorage.setItem(draftKey(problem.slug, language), next);
      }
    } catch {
      // A failed draft save must never block editing.
    }
  }

  function handleResetCode() {
    updateCode(starters[language]);
    setRunResult(null);
    setSubmitResult(null);
    setMessage(null);
  }

  function handleEditorScroll() {
    if (gutterRef.current && editorRef.current) {
      gutterRef.current.scrollTop = editorRef.current.scrollTop;
    }
  }

  function handleEditorKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }
    // Ctrl/Cmd+Enter runs the visible tests.
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (busy === null) {
        void handleRun();
      }
      return;
    }
    if (event.key !== "Tab") {
      return;
    }
    // Tab indents; Shift+Tab outdents. Focus stays in the editor,
    // which is what a code editor is expected to do.
    event.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    if (!event.shiftKey) {
      const next = code.slice(0, start) + "  " + code.slice(end);
      updateCode(next);
      requestAnimationFrame(() => {
        editor.selectionStart = start + 2;
        editor.selectionEnd = start + 2;
      });
      return;
    }
    const lineStart = code.lastIndexOf("\n", start - 1) + 1;
    const line = code.slice(lineStart, end);
    const outdented = line.replace(/^ {1,2}/, "");
    const removed = line.length - outdented.length;
    if (removed === 0) {
      return;
    }
    const next = code.slice(0, lineStart) + outdented + code.slice(end);
    updateCode(next);
    requestAnimationFrame(() => {
      editor.selectionStart = Math.max(lineStart, start - removed);
      editor.selectionEnd = Math.max(lineStart, end - removed);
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

  function handleDividerPointerDown(
    event: React.PointerEvent<HTMLDivElement>
  ) {
    const container = splitRef.current;
    if (!container) {
      return;
    }
    event.preventDefault();
    const move = (moveEvent: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const percent = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(28, Math.min(65, percent)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function handleDividerKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplitPercent((value) => Math.max(28, value - 2));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplitPercent((value) => Math.min(65, value + 2));
    }
  }

  const latest = submitResult ?? runResult;

  return (
    <div className="space-y-6">
      <Alert tone="warning" title="Demo-grade execution — not production isolation">
        Your code runs on this server, not in a sandbox: each run gets at
        most {Math.round(problem.timeLimitMs / 1000)} seconds, 64 KB of
        output, and its working files are deleted afterwards. It has no
        network isolation, so do not run code you do not trust here. That
        is enough for learning, but it is not the isolation a production
        platform needs — that is why the production path runs code on a
        separate Judge0 server instead.
      </Alert>

      {!signedIn ? (
        <Alert tone="info">
          <Link className="font-medium underline underline-offset-2" href="/login">
            Sign in
          </Link>{" "}
          to run code and keep a submission history. You can read the
          problem and edit the starter code without an account.
        </Alert>
      ) : null}

      <div
        ref={splitRef}
        className="grid gap-6 lg:grid-cols-[var(--split)_1rem_minmax(0,1fr)] lg:gap-0"
        style={{ "--split": `${splitPercent}%` } as React.CSSProperties}
      >
        <section aria-label="Problem statement" className="min-w-0 lg:pr-2">
          <Card className="p-5 sm:p-6 lg:sticky lg:top-24">
            <p className="text-sm text-muted">
              {problem.module.title} · {problem.lesson.title}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">
              {problem.title}
            </h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <DifficultyBadge difficulty={problem.difficulty} />
              <Badge>
                Time limit {Math.round(problem.timeLimitMs / 1000)}s
              </Badge>
              <Badge>Memory limit {problem.memoryLimitMb} MB</Badge>
            </div>
            <p className="mt-4 leading-7 text-foreground">
              {problem.description}
            </p>
            <h2 className="mt-6 font-semibold">Sample tests</h2>
            <ul className="mt-2 space-y-2">
              {problem.visibleTestCases.map((testCase) => (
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
            <p className="mt-4 text-sm leading-6 text-muted">
              Run checks these sample tests. Submit also checks hidden
              tests, whose inputs stay on the server.
            </p>
            <p className="mt-5 text-sm">
              <Link
                className="font-medium hover:underline"
                href={`/lessons/${problem.module.slug}/${problem.lesson.slug}`}
              >
                ← Back to the lesson: {problem.lesson.title}
              </Link>
            </p>
          </Card>
        </section>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize problem and editor panels"
          aria-valuenow={Math.round(splitPercent)}
          aria-valuemin={28}
          aria-valuemax={65}
          tabIndex={0}
          onPointerDown={handleDividerPointerDown}
          onKeyDown={handleDividerKeyDown}
          className="hidden cursor-col-resize items-stretch justify-center lg:flex"
        >
          <span aria-hidden="true" className="w-1 rounded-full bg-border-strong" />
        </div>

        <section aria-label="Code editor and results" className="min-w-0 lg:pl-2">
          <Card className="p-5 sm:p-6">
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
                className="min-h-11 rounded-control border border-border-strong bg-surface px-2 py-2 text-sm text-foreground"
              >
                <option value="javascript">JavaScript</option>
                <option value="python">Python</option>
              </select>
              {edited ? <Badge tone="accent">Edited — draft saved in this browser</Badge> : <Badge>Starter code</Badge>}
            </div>
            <p className="mt-2 text-sm text-muted">
              {language === "python"
                ? "Your code must define a function named solve(...)."
                : "Your code must export a function (module.exports = yourFunction)."}{" "}
              Tab indents, Shift+Tab outdents, Ctrl+Enter runs the sample
              tests.
            </p>

            <div className="mt-3 flex overflow-hidden rounded-control border border-border-strong">
              <div
                ref={gutterRef}
                aria-hidden="true"
                className="w-12 shrink-0 overflow-hidden bg-surface-muted py-3 text-right font-mono text-sm leading-6 text-faint select-none"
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
                onChange={(event) => updateCode(event.target.value)}
                onScroll={handleEditorScroll}
                onKeyDown={handleEditorKeyDown}
                spellCheck={false}
                rows={16}
                aria-label={`Your ${language} code`}
                className="w-full resize-y overflow-auto bg-surface px-3 py-3 font-mono text-sm leading-6 whitespace-pre text-foreground outline-none"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleRun()}
                disabled={busy !== null}
                className={buttonClasses("secondary")}
              >
                {busy === "run" ? "Running…" : "Run sample tests"}
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={busy !== null}
                className={buttonClasses("primary")}
              >
                {busy === "submit" ? "Submitting…" : "Submit (all tests)"}
              </button>
              <button
                type="button"
                onClick={handleResetCode}
                disabled={busy !== null || !edited}
                className={buttonClasses("ghost")}
              >
                Reset code
              </button>
            </div>

            {message ? (
              <div className="mt-4">
                <Alert tone="danger">{message}</Alert>
              </div>
            ) : null}

            <div aria-live="polite">
              {latest ? (
                <section aria-label="Results" className="mt-6">
                  <h2 className="text-lg font-semibold">
                    {submitResult
                      ? `Submission: ${statusLabel(submitResult.status)}`
                      : "Sample test results"}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {latest.passedCount} of {latest.totalCount} test cases
                    passed · {latest.runtimeMs} ms total
                    {submitResult
                      ? " · Hidden test cases show pass or fail only — their inputs and expected outputs stay on the server."
                      : " · Sample tests only. Submit to check the hidden ones."}
                  </p>
                  {latest.passedCount === latest.totalCount ? (
                    <div className="mt-3">
                      <Alert tone="success">
                        ✓ All {latest.totalCount} test cases passed.
                      </Alert>
                    </div>
                  ) : null}
                  <ul className="mt-3 space-y-2">
                    {latest.results.map((result) => (
                      <li
                        key={result.order}
                        className={`rounded-control border p-3 text-sm ${
                          result.passed
                            ? "border-success bg-success-soft"
                            : "border-danger bg-danger-soft"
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
                              <code className="font-mono break-all">
                                {result.input}
                              </code>
                            </p>
                            <p className="mt-1">
                              <span className="font-semibold">Expected:</span>{" "}
                              <code className="font-mono break-all">
                                {result.expectedOutput}
                              </code>
                            </p>
                            {result.actualOutput !== undefined ? (
                              <p className="mt-1">
                                <span className="font-semibold">Got:</span>{" "}
                                <code className="font-mono break-all">
                                  {result.actualOutput}
                                </code>
                              </p>
                            ) : null}
                          </>
                        ) : null}
                        {result.error ? (
                          <p className="mt-1 whitespace-pre-wrap">{result.error}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          </Card>

          {signedIn ? (
            <Card className="mt-6 p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Your submissions</h2>
              {!historyLoaded ? (
                <p className="mt-2 text-sm text-muted" role="status">
                  Loading submission history…
                </p>
              ) : submissions.length === 0 ? (
                <p className="mt-2 text-sm leading-6 text-muted">
                  No submissions yet. Your first submit will appear here.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {submissions.map((submission) => (
                    <li
                      key={submission.id}
                      className="rounded-control border border-border bg-surface p-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <Badge
                          tone={
                            submission.status === "PASSED"
                              ? "success"
                              : submission.status === "FAILED"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {submission.status === "PASSED" ? "✓ " : ""}
                          {statusLabel(submission.status)}
                        </Badge>
                        <span className="text-muted">{submission.language}</span>
                        <span className="text-muted">
                          {submission.runtimeMs ?? "?"} ms
                        </span>
                        <span className="text-muted">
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
                          aria-expanded={expandedCode === submission.id}
                          className="ml-auto min-h-11 rounded-control px-2 font-medium hover:bg-surface-muted"
                        >
                          {expandedCode === submission.id
                            ? "Hide code"
                            : "View code"}
                        </button>
                      </div>
                      {expandedCode === submission.id ? (
                        <pre className="mt-3 overflow-x-auto rounded-control bg-code-background p-3 font-mono text-xs leading-5 text-code-foreground">
                          {submission.code}
                        </pre>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}
        </section>
      </div>
    </div>
  );
}

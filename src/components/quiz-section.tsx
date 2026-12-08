"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";

/**
 * The lesson quiz: "Check your understanding". Loads the questions
 * from the API (which never sends correct answers or explanations),
 * shows one question at a time with four option buttons, then submits
 * the answers and shows the server-scored result with explanations.
 * The quiz can be retaken; every submit records a new attempt.
 */

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  order: number;
}

interface QuizData {
  id: string;
  lessonId: string;
  questions: QuizQuestion[];
}

interface QuizResultItem {
  correct: boolean;
  explanation: string;
}

interface QuizResult {
  score: number;
  total: number;
  perQuestion: QuizResultItem[];
}

interface AttemptSummary {
  score: number;
  totalQuestions: number;
  completedAt: string;
}

interface BestScore {
  score: number;
  totalQuestions: number;
}

type Phase = "loading" | "ready" | "taking" | "result";

export function QuizSection({
  moduleSlug,
  lessonSlug,
}: {
  moduleSlug: string;
  lessonSlug: string;
}) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [best, setBest] = useState<BestScore | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(true);

  useEffect(() => {
    // Load the quiz once, when the lesson page opens.
    let cancelled = false;
    void (async () => {
      const base = `/api/lessons/${moduleSlug}/${lessonSlug}/quiz`;
      const [quizResult, attemptsResult] = await Promise.all([
        apiRequest<{ quiz?: QuizData; bestScore?: BestScore | null }>(base),
        apiRequest<{ attempts?: AttemptSummary[] }>(`${base}/attempts`),
      ]);
      if (cancelled) {
        return;
      }
      if (quizResult.status === 401 || attemptsResult.status === 401) {
        setSignedIn(false);
        setPhase("ready");
        return;
      }
      if (!quizResult.ok || !quizResult.data?.quiz) {
        setMessage(quizResult.error ?? "Could not load the quiz.");
        setPhase("ready");
        return;
      }
      const loaded = quizResult.data.quiz;
      setQuiz(loaded);
      setAnswers(loaded.questions.map(() => null));
      setQuestionIndex(0);
      setResult(null);
      if (quizResult.data.bestScore) {
        setBest(quizResult.data.bestScore);
      } else if (
        attemptsResult.ok &&
        attemptsResult.data?.attempts &&
        attemptsResult.data.attempts.length > 0
      ) {
        const top = attemptsResult.data.attempts.reduce(
          (bestSoFar, attempt) =>
            attempt.score > bestSoFar.score ? attempt : bestSoFar
        );
        setBest({ score: top.score, totalQuestions: top.totalQuestions });
      }
      setPhase("ready");
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function chooseOption(optionIndex: number): void {
    setAnswers((current) =>
      current.map((answer, index) =>
        index === questionIndex ? optionIndex : answer
      )
    );
  }

  async function handleSubmit(): Promise<void> {
    if (!quiz) {
      return;
    }
    if (answers.some((answer) => answer === null)) {
      setMessage("Answer every question before submitting.");
      return;
    }
    setBusy(true);
    setMessage(null);
    const result = await apiRequest<QuizResult>(
      `/api/lessons/${moduleSlug}/${lessonSlug}/quiz/submit`,
      {
        method: "POST",
        body: { answers: answers as number[] },
      }
    );
    setBusy(false);
    if (!result.ok || !result.data) {
      setMessage(result.error ?? "Could not submit the quiz.");
      return;
    }
    setResult(result.data);
    const scored = result.data;
    setBest((current) =>
      !current || scored.score > current.score
        ? { score: scored.score, totalQuestions: scored.total }
        : current
    );
    setPhase("result");
  }

  function handleRetake(): void {
    if (!quiz) {
      return;
    }
    setAnswers(quiz.questions.map(() => null));
    setQuestionIndex(0);
    setResult(null);
    setMessage(null);
    setPhase("taking");
  }

  if (!signedIn) {
    return (
      <section
        aria-label="Quiz"
        className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-lg font-semibold">Check your understanding</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Sign in to take the quiz for this lesson and keep your score.
        </p>
        <p className="mt-4">
          <a
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
            href="/login"
          >
            Sign in
          </a>
        </p>
      </section>
    );
  }

  if (phase === "loading") {
    return (
      <section
        aria-label="Quiz"
        className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-lg font-semibold">Check your understanding</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Loading the quiz…
        </p>
      </section>
    );
  }

  if (!quiz || quiz.questions.length === 0) {
    return (
      <section
        aria-label="Quiz"
        className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-lg font-semibold">Check your understanding</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          This lesson has no quiz.
        </p>
        {message ? (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
        ) : null}
      </section>
    );
  }

  const totalQuestions = quiz.questions.length;

  if (phase === "result" && result) {
    return (
      <section
        aria-label="Quiz result"
        className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-lg font-semibold">Your score</h2>
        <p className="mt-2 text-2xl font-bold">
          {result.score} out of {result.total}
        </p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {result.score === result.total
            ? "Perfect score — well done."
            : "Review the explanations below, then retake the quiz when you are ready."}
        </p>
        <ol className="mt-6 space-y-4">
          {quiz.questions.map((question, index) => {
            const item = result.perQuestion[index];
            const chosen = answers[index];
            return (
              <li
                key={question.id}
                className="rounded-md border border-zinc-200 p-4 dark:border-zinc-700"
              >
                <p className="font-medium">
                  <span
                    className={
                      item.correct ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"
                    }
                  >
                    {item.correct ? "✓ Correct" : "✗ Wrong"}
                  </span>{" "}
                  — {question.question}
                </p>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  Your answer:{" "}
                  {chosen !== null && chosen !== undefined
                    ? question.options[chosen]
                    : "No answer"}
                </p>
                <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                  {item.explanation}
                </p>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={handleRetake}
          className="mt-6 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Retake the quiz
        </button>
      </section>
    );
  }

  if (phase === "ready") {
    return (
      <section
        aria-label="Quiz"
        className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-lg font-semibold">Check your understanding</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {totalQuestions} questions about this lesson. Your answers are
          scored on the server, and you can retake the quiz as many times
          as you like.
        </p>
        {best ? (
          <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            Your best score so far: {best.score} out of{" "}
            {best.totalQuestions}
          </p>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">
            You have not taken this quiz yet.
          </p>
        )}
        <button
          type="button"
          onClick={() => setPhase("taking")}
          className="mt-4 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          {best ? "Take the quiz again" : "Start the quiz"}
        </button>
        {message ? (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
        ) : null}
      </section>
    );
  }

  const question = quiz.questions[questionIndex];
  const answeredCount = answers.filter((answer) => answer !== null).length;

  return (
    <section
      aria-label="Quiz"
      className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 className="text-lg font-semibold">Check your understanding</h2>
      <p className="mt-2 text-sm text-zinc-500">
        Question {questionIndex + 1} of {totalQuestions} · {answeredCount} of{" "}
        {totalQuestions} answered
      </p>
      <p className="mt-4 font-medium leading-7">{question.question}</p>
      <div className="mt-4 space-y-2" role="group" aria-label="Answer options">
        {question.options.map((option, optionIndex) => (
          <button
            key={optionIndex}
            type="button"
            onClick={() => chooseOption(optionIndex)}
            aria-pressed={answers[questionIndex] === optionIndex}
            className={`block w-full rounded-md border px-4 py-3 text-left text-sm ${
              answers[questionIndex] === optionIndex
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-300 hover:border-zinc-500 dark:border-zinc-700 dark:hover:border-zinc-500"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setQuestionIndex((index) => Math.max(0, index - 1))}
          disabled={questionIndex === 0}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 dark:border-zinc-700"
        >
          ← Previous
        </button>
        {questionIndex === totalQuestions - 1 ? (
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={busy}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {busy ? "Submitting…" : "Submit answers"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              setQuestionIndex((index) =>
                Math.min(totalQuestions - 1, index + 1)
              )
            }
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700"
          >
            Next →
          </button>
        )}
      </div>
      {message ? (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
      ) : null}
    </section>
  );
}

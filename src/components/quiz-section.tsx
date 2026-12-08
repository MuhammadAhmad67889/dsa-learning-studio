"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, ButtonLink, Card, ProgressBar, Skeleton, buttonClasses } from "@/components/ui";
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
  const questionRef = useRef<HTMLParagraphElement>(null);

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

  useEffect(() => {
    // Move focus to the new question so keyboard and screen-reader
    // users land on it instead of staying on the Next button.
    if (phase === "taking") {
      questionRef.current?.focus();
    }
  }, [phase, questionIndex]);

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
      <Card className="p-5 sm:p-6">
        <h2 className="text-xl font-semibold">Check your understanding</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Sign in to take the quiz for this lesson and keep your score.
        </p>
        <p className="mt-4">
          <ButtonLink href="/login">Sign in</ButtonLink>
        </p>
      </Card>
    );
  }

  if (phase === "loading") {
    return (
      <Card className="p-5 sm:p-6">
        <h2 className="text-xl font-semibold">Check your understanding</h2>
        <p className="sr-only" role="status">
          Loading the quiz…
        </p>
        <Skeleton className="mt-4 h-5 w-2/3" />
        <Skeleton className="mt-3 h-11 w-full" />
        <Skeleton className="mt-2 h-11 w-full" />
      </Card>
    );
  }

  if (!quiz || quiz.questions.length === 0) {
    return (
      <Card className="p-5 sm:p-6">
        <h2 className="text-xl font-semibold">Check your understanding</h2>
        <p className="mt-2 text-sm text-muted">
          This lesson has no quiz.
        </p>
        {message ? (
          <div className="mt-4">
            <Alert tone="danger">{message}</Alert>
          </div>
        ) : null}
      </Card>
    );
  }

  const totalQuestions = quiz.questions.length;

  if (phase === "result" && result) {
    return (
      <Card className="p-5 sm:p-6">
        <h2 className="text-xl font-semibold">Your score</h2>
        <p className="mt-2 text-2xl font-bold">
          {result.score} out of {result.total}
        </p>
        <p className="mt-1 text-sm text-muted">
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
                className="rounded-control border border-border p-4"
              >
                <p className="font-medium">
                  <span
                    className={
                      item.correct ? "text-success" : "text-danger"
                    }
                  >
                    {item.correct ? "✓ Correct" : "✗ Wrong"}
                  </span>{" "}
                  — {question.question}
                </p>
                <p className="mt-2 text-sm text-muted">
                  Your answer:{" "}
                  {chosen !== null && chosen !== undefined
                    ? question.options[chosen]
                    : "No answer"}
                </p>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  {item.explanation}
                </p>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={handleRetake}
          className={buttonClasses("primary", "mt-6")}
        >
          Retake the quiz
        </button>
      </Card>
    );
  }

  if (phase === "ready") {
    return (
      <Card className="p-5 sm:p-6">
        <h2 className="text-xl font-semibold">Check your understanding</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          {totalQuestions} questions about this lesson. Your answers are
          scored on the server, and you can retake the quiz as many times
          as you like.
        </p>
        {best ? (
          <p className="mt-2 text-sm font-medium text-success">
            Your best score so far: {best.score} out of{" "}
            {best.totalQuestions}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">
            You have not taken this quiz yet.
          </p>
        )}
        <button
          type="button"
          onClick={() => setPhase("taking")}
          className={buttonClasses("primary", "mt-4")}
        >
          {best ? "Take the quiz again" : "Start the quiz"}
        </button>
        {message ? (
          <div className="mt-4">
            <Alert tone="danger">{message}</Alert>
          </div>
        ) : null}
      </Card>
    );
  }

  const question = quiz.questions[questionIndex];
  const answeredCount = answers.filter((answer) => answer !== null).length;

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Check your understanding</h2>
      <p className="mt-2 text-sm text-muted">
        Question {questionIndex + 1} of {totalQuestions} · {answeredCount} of{" "}
        {totalQuestions} answered
      </p>
      <ProgressBar
        value={answeredCount}
        max={totalQuestions}
        label={`Quiz progress: ${answeredCount} of ${totalQuestions} answered`}
        className="mt-3"
      />
      <p
        ref={questionRef}
        tabIndex={-1}
        className="mt-5 text-base font-medium leading-7"
      >
        {question.question}
      </p>
      <div className="mt-4 space-y-2" role="group" aria-label="Answer options">
        {question.options.map((option, optionIndex) => (
          <button
            key={optionIndex}
            type="button"
            onClick={() => chooseOption(optionIndex)}
            aria-pressed={answers[questionIndex] === optionIndex}
            className={`flex min-h-11 w-full items-center gap-3 rounded-control border px-4 py-3 text-left text-sm ${answers[questionIndex] === optionIndex
                ? "border-accent bg-accent-soft text-accent-soft-foreground"
                : "border-border-strong hover:border-accent hover:bg-surface-muted"
              }`}
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current text-xs font-semibold"
            >
              {String.fromCharCode(65 + optionIndex)}
            </span>
            <span>{option}</span>
            {answers[questionIndex] === optionIndex ? (
              <span className="ml-auto text-xs font-semibold">Selected</span>
            ) : null}
          </button>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setQuestionIndex((index) => Math.max(0, index - 1))}
          disabled={questionIndex === 0}
          className={buttonClasses("secondary")}
        >
          ← Previous
        </button>
        {questionIndex === totalQuestions - 1 ? (
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={busy}
            className={buttonClasses("primary")}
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
            className={buttonClasses("secondary")}
          >
            Next →
          </button>
        )}
      </div>
      {message ? (
        <div className="mt-4">
          <Alert tone="danger">{message}</Alert>
        </div>
      ) : null}
    </Card>
  );
}

"use client";

import { useEffect, useState } from "react";

/**
 * Shared step-through controls for every visualizer. The hook owns the
 * current step index, play/pause, and speed; the controls render the
 * buttons. Playing advances one step per tick until the last step.
 */

export function useStepper(totalSteps: number, initialSpeedMs = 900) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(initialSpeedMs);

  const safeTotal = Math.max(1, totalSteps);
  const current = Math.min(index, safeTotal - 1);

  useEffect(() => {
    if (!playing) {
      return;
    }
    if (current >= safeTotal - 1) {
      return;
    }
    const timer = setTimeout(() => {
      const nextIndex = Math.min(current + 1, safeTotal - 1);
      setIndex(nextIndex);
      // Stop on the last step, inside the timer callback rather than
      // the effect body, so playback ends cleanly.
      if (nextIndex >= safeTotal - 1) {
        setPlaying(false);
      }
    }, speedMs);
    return () => clearTimeout(timer);
  }, [playing, current, safeTotal, speedMs]);

  function goTo(step: number): void {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(step, safeTotal - 1)));
  }

  return {
    index: current,
    total: safeTotal,
    playing,
    speedMs,
    next: () => goTo(current + 1),
    prev: () => goTo(current - 1),
    reset: () => goTo(0),
    togglePlay: () => {
      if (current >= safeTotal - 1) {
        setIndex(0);
      }
      setPlaying((wasPlaying) => !wasPlaying);
    },
    setSpeedMs,
  };
}

export type Stepper = ReturnType<typeof useStepper>;

const SPEEDS = [
  { label: "Slow", ms: 1400 },
  { label: "Normal", ms: 900 },
  { label: "Fast", ms: 450 },
];

export function StepControls({
  stepper,
  label,
}: {
  stepper: Stepper;
  label: string;
}) {
  return (
    <div className="mt-4">
      <p className="min-h-10 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
        {label}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={stepper.prev}
          disabled={stepper.index === 0}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 dark:border-zinc-700"
        >
          ← Prev
        </button>
        <button
          type="button"
          onClick={stepper.togglePlay}
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          {stepper.playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={stepper.next}
          disabled={stepper.index === stepper.total - 1}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 dark:border-zinc-700"
        >
          Next →
        </button>
        <button
          type="button"
          onClick={stepper.reset}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700"
        >
          Reset
        </button>
        <label className="ml-2 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          Speed
          <select
            value={stepper.speedMs}
            onChange={(event) =>
              stepper.setSpeedMs(Number(event.target.value))
            }
            className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            {SPEEDS.map((speed) => (
              <option key={speed.ms} value={speed.ms}>
                {speed.label}
              </option>
            ))}
          </select>
        </label>
        <span className="ml-auto text-sm text-zinc-500">
          Step {stepper.index + 1} of {stepper.total}
        </span>
      </div>
    </div>
  );
}

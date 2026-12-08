"use client";

import { useEffect, useState } from "react";
import { ProgressBar } from "@/components/ui";

/**
 * Shared step-through controls for every visualizer. The hook owns the
 * current step index, play/pause, and speed; the controls render the
 * buttons. Playing advances one step per tick until the last step,
 * and the timer is always cleaned up, so leaving the lesson stops it.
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

/** Small color legend so highlight meaning never relies on color
 * alone or on guessing. */
export function VizLegend({
  items,
}: {
  items: { swatchClass: string; label: string }[];
}) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`inline-block h-3 w-3 rounded-sm border border-border-strong ${item.swatchClass}`}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

const CONTROL_BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 py-2 text-sm font-medium text-foreground hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40";

export function StepControls({
  stepper,
  label,
}: {
  stepper: Stepper;
  label: string;
}) {
  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    // Arrow keys step through the visualization when focus is inside
    // the control group, without hijacking keys anywhere else.
    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepper.next();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepper.prev();
    } else if (event.key === "Home") {
      event.preventDefault();
      stepper.reset();
    }
  }

  return (
    <div className="mt-4">
      <div
        aria-live="polite"
        className="min-h-12 rounded-control bg-surface-muted px-4 py-3"
      >
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">
          Step {stepper.index + 1} of {stepper.total} — what is happening
        </p>
        <p className="mt-1 text-sm leading-6 text-foreground">{label}</p>
      </div>
      <ProgressBar
        value={stepper.index + 1}
        max={stepper.total}
        label={`Visualization progress: step ${stepper.index + 1} of ${stepper.total}`}
        className="mt-3"
      />
      <div
        className="mt-3 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Visualization controls. Use the left and right arrow keys to step."
        onKeyDown={handleKeyDown}
      >
        <button
          type="button"
          onClick={stepper.prev}
          disabled={stepper.index === 0}
          aria-label="Previous step"
          className={CONTROL_BUTTON}
        >
          <span aria-hidden="true">←</span> Previous
        </button>
        <button
          type="button"
          onClick={stepper.togglePlay}
          aria-label={
            stepper.playing ? "Pause visualization" : "Play visualization"
          }
          aria-pressed={stepper.playing}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
        >
          <span aria-hidden="true">{stepper.playing ? "❚❚" : "▶"}</span>
          {stepper.playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={stepper.next}
          disabled={stepper.index === stepper.total - 1}
          aria-label="Next step"
          className={CONTROL_BUTTON}
        >
          Next <span aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          onClick={stepper.reset}
          aria-label="Reset visualization to the first step"
          className={CONTROL_BUTTON}
        >
          Reset
        </button>
        <label className="ml-1 flex min-h-11 items-center gap-2 text-sm text-muted">
          Speed
          <select
            value={stepper.speedMs}
            onChange={(event) =>
              stepper.setSpeedMs(Number(event.target.value))
            }
            aria-label="Playback speed"
            className="min-h-11 rounded-control border border-border-strong bg-surface px-2 py-2 text-sm text-foreground"
          >
            {SPEEDS.map((speed) => (
              <option key={speed.ms} value={speed.ms}>
                {speed.label}
              </option>
            ))}
          </select>
        </label>
        <span className="ml-auto text-sm text-muted" aria-hidden="true">
          Step {stepper.index + 1} of {stepper.total}
        </span>
      </div>
    </div>
  );
}

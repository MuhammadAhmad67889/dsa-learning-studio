"use client";

import { useEffect, useRef, useState } from "react";
import { ProgressBar } from "@/components/ui";
import {
  PLAYBACK_SPEEDS,
  advancePlayback,
  createPlaybackState,
  delayForSpeed,
  executionLog,
  isPlaybackComplete,
  isPlaybackSpeed,
  movePlayback,
  seekPlayback,
  setPlaybackSpeed,
  togglePlayback,
  type PlaybackSpeed,
  type SimulationVariable,
} from "@/lib/simulation";

export function useStepper(totalSteps: number, resetKey = "") {
  const [state, setState] = useState(() => createPlaybackState(totalSteps));
  const resetId = `${resetKey}:${totalSteps}`;
  const [lastResetId, setLastResetId] = useState(resetId);
  if (lastResetId !== resetId) {
    setLastResetId(resetId);
    setState((current) => createPlaybackState(totalSteps, current.speed));
  }
  const total = Math.max(1, totalSteps);
  const index = Math.min(state.index, total - 1);
  const currentState = { ...state, index, total };

  useEffect(() => {
    if (!state.playing || index >= total - 1) {
      return;
    }
    const timer = setTimeout(() => {
      setState((current) =>
        advancePlayback({ ...current, index, total })
      );
    }, delayForSpeed(state.speed));
    return () => clearTimeout(timer);
  }, [state.playing, state.speed, index, total]);

  return {
    index,
    total,
    playing: state.playing,
    speed: state.speed,
    speedMs: delayForSpeed(state.speed),
    complete: isPlaybackComplete(currentState),
    next: () => setState((current) => movePlayback({ ...current, index, total }, 1)),
    prev: () => setState((current) => movePlayback({ ...current, index, total }, -1)),
    reset: () => setState((current) => seekPlayback({ ...current, total }, 0)),
    goTo: (step: number) =>
      setState((current) => seekPlayback({ ...current, total }, step)),
    togglePlay: () =>
      setState((current) => togglePlayback({ ...current, index, total })),
    setSpeed: (speed: PlaybackSpeed) =>
      setState((current) => setPlaybackSpeed(current, speed)),
  };
}

export type Stepper = ReturnType<typeof useStepper>;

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
  labels,
  variables,
}: {
  stepper: Stepper;
  label: string;
  labels?: readonly string[];
  variables?: readonly SimulationVariable[];
}) {
  const logRef = useRef<HTMLOListElement>(null);
  const log = executionLog(labels ?? [label], stepper.index);

  useEffect(() => {
    const list = logRef.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  }, [stepper.index]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) {
      return;
    }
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
          Step {stepper.index + 1} of {stepper.total}
          {stepper.complete ? " — done" : " — what is happening"}
        </p>
        <p className="mt-1 text-sm leading-6 text-foreground">{label}</p>
      </div>

      {variables && variables.length > 0 ? (
        <div className="mt-3 rounded-control border border-border p-3">
          <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
            Variables
          </h3>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            {variables.map((variable) => (
              <div key={variable.name} className="min-w-0">
                <dt className="font-mono text-xs text-muted">{variable.name}</dt>
                <dd className="truncate font-medium" title={variable.value}>
                  {variable.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      <ProgressBar
        value={stepper.index + 1}
        max={stepper.total}
        label={`Visualization progress: step ${stepper.index + 1} of ${stepper.total}`}
        className="mt-3"
      />
      <label className="mt-2 flex items-center gap-3 text-sm text-muted">
        <span>Seek</span>
        <input
          type="range"
          min={0}
          max={stepper.total - 1}
          step={1}
          value={stepper.index}
          onChange={(event) => stepper.goTo(Number(event.target.value))}
          aria-label={`Seek to step, currently step ${stepper.index + 1} of ${stepper.total}`}
          className="min-h-11 flex-1 accent-[var(--accent)]"
        />
        <span>
          {stepper.index + 1}/{stepper.total}
        </span>
      </label>

      <div
        className="mt-1 flex flex-wrap items-center gap-2"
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
          aria-label={stepper.playing ? "Pause visualization" : "Play visualization"}
          aria-pressed={stepper.playing}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
        >
          <span aria-hidden="true">{stepper.playing ? "❚❚" : "▶"}</span>
          {stepper.playing ? "Pause" : stepper.complete ? "Play again" : "Play"}
        </button>
        <button
          type="button"
          onClick={stepper.next}
          disabled={stepper.complete}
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
            value={stepper.speed}
            onChange={(event) => {
              const speed = Number(event.target.value);
              if (isPlaybackSpeed(speed)) {
                stepper.setSpeed(speed);
              }
            }}
            aria-label="Playback speed"
            className="min-h-11 rounded-control border border-border-strong bg-surface px-2 py-2 text-sm text-foreground"
          >
            {PLAYBACK_SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 rounded-control border border-border p-3">
        <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
          Execution log
        </h3>
        <ol
          ref={logRef}
          className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm"
          aria-label="Steps taken so far"
        >
          {log.map((entry) => (
            <li
              key={entry.step}
              aria-current={entry.current ? "step" : undefined}
              className={
                entry.current
                  ? "rounded bg-surface-muted px-2 py-1 font-medium"
                  : "px-2 py-1 text-muted"
              }
            >
              {entry.step}. {entry.label}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

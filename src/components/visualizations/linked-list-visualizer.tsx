"use client";

import { useMemo } from "react";
import {
  buildCycleDetectionSteps,
  buildLinkedListReverseSteps,
  buildLinkedListTraversalSteps,
} from "@/lib/visualization-steps";
import { StepControls, useStepper } from "./step-controls";

/**
 * Linked list visualizer: nodes as boxes joined by arrows. Traverse
 * walks the chain, reverse shows the flipped part growing, and cycle
 * runs the tortoise-and-hare detection.
 */

export interface LinkedListVisualizerConfig {
  mode: "traverse" | "reverse" | "cycle";
  initialValues: number[];
  loopBackIndex?: number;
}

function NodeRow({
  values,
  highlight,
  current,
  title,
  loopBackIndex,
}: {
  values: number[];
  highlight: number[];
  current: number;
  title: string;
  loopBackIndex?: number;
}) {
  if (values.length === 0) {
    return (
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</p>
        <p className="mt-1 text-sm text-zinc-500">Empty — no nodes.</p>
      </div>
    );
  }
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {values.map((value, index) => (
          <span key={index} className="flex items-center gap-1">
            <span
              className={`flex h-11 min-w-11 items-center justify-center rounded-md border px-2 text-base font-semibold ${
                highlight.includes(index)
                  ? "border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                  : current === index
                    ? "border-sky-500 bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-100"
                    : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
              }`}
            >
              {value}
            </span>
            {index < values.length - 1 ? (
              <span className="text-zinc-400" aria-hidden="true">→</span>
            ) : loopBackIndex !== undefined ? (
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                ↩ back to index {loopBackIndex}
              </span>
            ) : (
              <span className="text-xs text-zinc-500">∅</span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LinkedListVisualizer({ config }: { config: LinkedListVisualizerConfig }) {
  const steps = useMemo(() => {
    switch (config.mode) {
      case "reverse":
        return buildLinkedListReverseSteps(config.initialValues);
      case "cycle":
        return buildCycleDetectionSteps(config.initialValues, config.loopBackIndex ?? 0);
      case "traverse":
      default:
        return buildLinkedListTraversalSteps(config.initialValues);
    }
  }, [config]);
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];
  const isCycle = config.mode === "cycle";

  return (
    <div>
      <div className="space-y-3">
        <NodeRow
          values={step.values}
          highlight={step.highlight}
          current={step.current}
          title={config.mode === "reverse" ? "Reversed so far" : "List"}
          loopBackIndex={isCycle ? config.loopBackIndex : undefined}
        />
        {step.extra.length > 0 ? (
          <NodeRow values={step.extra} highlight={[]} current={-1} title="Still to flip" />
        ) : null}
      </div>
      <StepControls stepper={stepper} label={step.label} />
    </div>
  );
}

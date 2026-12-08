"use client";

import { useMemo } from "react";
import {
  buildBinarySearchSteps,
  buildBubbleSortSteps,
  buildLinearSearchSteps,
  buildSlidingWindowSteps,
  buildTwoPointerSteps,
} from "@/lib/visualization-steps";
import { StepControls, useStepper } from "./step-controls";

/**
 * Array visualizer: a row of boxes with highlighted indexes and named
 * pointers (lo/hi, left/right). The mode comes from the lesson config:
 * search, binary-search, two-pointers, sliding-window, or bubble.
 */

export interface ArrayVisualizerConfig {
  mode: "search" | "binary-search" | "two-pointers" | "sliding-window" | "bubble";
  initialValues: number[];
  target?: number;
  windowSize?: number;
}

export function ArrayVisualizer({ config }: { config: ArrayVisualizerConfig }) {
  const steps = useMemo(() => {
    switch (config.mode) {
      case "binary-search":
        return buildBinarySearchSteps(config.initialValues, config.target ?? 0);
      case "two-pointers":
        return buildTwoPointerSteps(config.initialValues, config.target ?? 0);
      case "sliding-window":
        return buildSlidingWindowSteps(config.initialValues, config.windowSize ?? 3);
      case "bubble":
        return buildBubbleSortSteps(config.initialValues).map((step) => ({
          values: step.values,
          highlight: step.compare,
          pointers: [],
          label: step.label,
        }));
      case "search":
      default:
        return buildLinearSearchSteps(config.initialValues, config.target ?? 0);
    }
  }, [config]);
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];

  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="img" aria-label={`Array: ${step.values.join(", ")}`}>
        {step.values.map((value, index) => {
          const highlighted = step.highlight.includes(index);
          return (
            <div key={index} className="flex w-12 flex-col items-center gap-1">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-md border text-base font-semibold ${
                  highlighted
                    ? "border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                    : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                }`}
              >
                {value}
              </div>
              <span className="text-xs text-zinc-500">{index}</span>
              {step.pointers
                .filter((pointer) => pointer.index === index)
                .map((pointer) => (
                  <span key={pointer.label} className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {pointer.label}
                  </span>
                ))}
            </div>
          );
        })}
      </div>
      <StepControls stepper={stepper} label={step.label} />
    </div>
  );
}

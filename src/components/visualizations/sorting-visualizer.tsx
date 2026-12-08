"use client";

import { useMemo, useState } from "react";
import {
  buildBubbleSortSteps,
  buildInsertionSortSteps,
  buildMergeSortSteps,
  buildQuickSortSteps,
  buildSelectionSortSteps,
} from "@/lib/visualization-steps";
import { StepControls, useStepper } from "./step-controls";

/**
 * Sorting visualizer: bars whose heights are the values. The two
 * compared bars are amber, a swap is marked, and the finished tail of
 * the array is shaded green. The reader can switch algorithms.
 */

export interface SortingVisualizerConfig {
  algorithm: "bubble" | "insertion" | "selection" | "quick" | "merge";
  initialValues: number[];
}

type Algorithm = SortingVisualizerConfig["algorithm"];

const ALGORITHMS: { id: Algorithm; label: string }[] = [
  { id: "bubble", label: "Bubble" },
  { id: "insertion", label: "Insertion" },
  { id: "selection", label: "Selection" },
  { id: "quick", label: "Quick" },
  { id: "merge", label: "Merge" },
];

export function SortingVisualizer({ config }: { config: SortingVisualizerConfig }) {
  const [algorithm, setAlgorithm] = useState<Algorithm>(config.algorithm);
  const steps = useMemo(() => {
    switch (algorithm) {
      case "insertion":
        return buildInsertionSortSteps(config.initialValues);
      case "selection":
        return buildSelectionSortSteps(config.initialValues);
      case "quick":
        return buildQuickSortSteps(config.initialValues);
      case "merge":
        return buildMergeSortSteps(config.initialValues);
      case "bubble":
      default:
        return buildBubbleSortSteps(config.initialValues);
    }
  }, [algorithm, config]);
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];
  const max = Math.max(...step.values, 1);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Sorting algorithm">
        {ALGORITHMS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setAlgorithm(option.id);
              stepper.reset();
            }}
            aria-pressed={algorithm === option.id}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
              algorithm === option.id
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-300 dark:border-zinc-700"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="flex h-40 items-end gap-1.5 rounded-md border border-zinc-200 p-3 dark:border-zinc-800" role="img" aria-label={`Bars: ${step.values.join(", ")}`}>
        {step.values.map((value, index) => {
          const compared = step.compare.includes(index);
          const sorted = index >= step.sortedFrom;
          return (
            <div key={index} className="flex flex-1 flex-col items-center justify-end gap-1 self-stretch">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">{value}</span>
              <div
                className={`w-full rounded-t-sm ${
                  compared
                    ? "bg-amber-500"
                    : sorted
                      ? "bg-emerald-500"
                      : "bg-zinc-400 dark:bg-zinc-500"
                }`}
                style={{ height: `${(value / max) * 75}%` }}
              />
              <span className="text-[10px] text-zinc-500">{index}</span>
            </div>
          );
        })}
      </div>
      <StepControls stepper={stepper} label={step.label} />
    </div>
  );
}

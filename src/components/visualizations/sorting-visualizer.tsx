"use client";

import { useMemo, useState } from "react";
import {
  buildBubbleSortSteps,
  buildInsertionSortSteps,
  buildMergeSortSteps,
  buildQuickSortSteps,
  buildSelectionSortSteps,
} from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { ArrayInput } from "./array-input";
import { StepControls, useStepper, VizLegend } from "./step-controls";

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
  const [values, setValues] = useState(config.initialValues);
  const steps = useMemo(() => {
    switch (algorithm) {
      case "insertion":
        return buildInsertionSortSteps(values);
      case "selection":
        return buildSelectionSortSteps(values);
      case "quick":
        return buildQuickSortSteps(values);
      case "merge":
        return buildMergeSortSteps(values);
      case "bubble":
      default:
        return buildBubbleSortSteps(values);
    }
  }, [algorithm, values]);
  const stepper = useStepper(steps.length, `${algorithm}:${values.join(",")}`);
  const step = steps[stepper.index];
  const max = Math.max(...step.values, 1);

  const variables = [
    simulationVariable("algorithm", algorithm),
    simulationVariable("compare", step.compare),
    simulationVariable(
      "compared values",
      step.compare.map((index) => step.values[index])
    ),
    simulationVariable("swapped", step.swapped),
    simulationVariable("sorted count", step.values.length - step.sortedFrom),
  ];

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Sorting algorithm">
        {ALGORITHMS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setAlgorithm(option.id);
            }}
            aria-pressed={algorithm === option.id}
            className={`min-h-11 rounded-control border px-3 py-1.5 text-sm font-medium ${algorithm === option.id
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border-strong"
              }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <ArrayInput values={values} onApply={setValues} minCount={2} minValue={1} label="Numbers to sort" />
      <div className="flex h-40 items-end gap-1.5 rounded-control border border-border p-3 " role="img" aria-label={`Bars: ${step.values.join(", ")}`}>
        {step.values.map((value, index) => {
          const compared = step.compare.includes(index);
          const swapped = compared && step.swapped;
          const sorted = index >= step.sortedFrom;
          return (
            <div key={index} className="flex flex-1 flex-col items-center justify-end gap-1 self-stretch">
              <span className="text-xs font-semibold text-muted">
                {swapped ? "⇄ " : ""}
                {value}
              </span>
              <div
                className={`w-full rounded-t-sm ${swapped
                    ? "bg-accent"
                    : compared
                      ? "bg-warning"
                      : sorted
                        ? "bg-success"
                        : "bg-border-strong"
                  }`}
                style={{ height: `${(value / max) * 75}%` }}
              />
              <span className="text-[10px] text-muted">{index}</span>
            </div>
          );
        })}
      </div>
      <VizLegend
        items={[
          { swatchClass: "bg-warning", label: "Being compared" },
          { swatchClass: "bg-accent", label: "Just swapped (⇄)" },
          { swatchClass: "bg-success", label: "Sorted" },
          { swatchClass: "bg-border-strong", label: "Not sorted yet" },
        ]}
      />
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import {
  buildBinarySearchSteps,
  buildBubbleSortSteps,
  buildLinearSearchSteps,
  buildSlidingWindowSteps,
  buildTwoPointerSteps,
} from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { ArrayInput } from "./array-input";
import { StepControls, useStepper, VizLegend } from "./step-controls";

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
  const [values, setValues] = useState(config.initialValues);
  const sortedInput = config.mode === "binary-search" || config.mode === "two-pointers";
  const steps = useMemo(() => {
    switch (config.mode) {
      case "binary-search":
        return buildBinarySearchSteps(values, config.target ?? 0);
      case "two-pointers":
        return buildTwoPointerSteps(values, config.target ?? 0);
      case "sliding-window":
        return buildSlidingWindowSteps(values, config.windowSize ?? 3);
      case "bubble":
        return buildBubbleSortSteps(values).map((step) => ({
          values: step.values,
          highlight: step.compare,
          pointers: [],
          label: step.label,
        }));
      case "search":
      default:
        return buildLinearSearchSteps(values, config.target ?? 0);
    }
  }, [config, values]);
  const stepper = useStepper(steps.length, `${config.mode}:${values.join(",")}`);
  const step = steps[stepper.index];

  const variables = [
    ...step.pointers.map((pointer) =>
      simulationVariable(pointer.label, pointer.index)
    ),
    simulationVariable("active", step.highlight),
    ...(config.target !== undefined
      ? [simulationVariable("target", config.target)]
      : []),
    ...(config.windowSize !== undefined
      ? [simulationVariable("window size", config.windowSize)]
      : []),
  ];

  return (
    <div>
      <ArrayInput
        values={values}
        onApply={setValues}
        sorted={sortedInput}
        minCount={config.mode === "sliding-window" ? (config.windowSize ?? 3) : config.mode === "two-pointers" ? 2 : 1}
      />
      <div className="flex flex-wrap gap-1.5" role="img" aria-label={`Array: ${step.values.join(", ")}`}>
        {step.values.map((value, index) => {
          const highlighted = step.highlight.includes(index);
          return (
            <div key={index} className="flex w-12 flex-col items-center gap-1">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-control border text-base font-semibold ${highlighted
                    ? "border-warning bg-warning-soft text-warning-soft-foreground"
                    : "border-border-strong bg-surface "
                  }`}
              >
                {value}
              </div>
              <span className="text-xs text-muted">{index}</span>
              {step.pointers
                .filter((pointer) => pointer.index === index)
                .map((pointer) => (
                  <span key={pointer.label} className="text-xs font-semibold text-foreground">
                    {pointer.label}
                  </span>
                ))}
            </div>
          );
        })}
      </div>
      <VizLegend
        items={[
          { swatchClass: "bg-warning-soft", label: "Active index" },
          { swatchClass: "bg-surface", label: "Not active" },
        ]}
      />
      <p className="mt-1 text-xs text-muted">Numbers under the boxes are array indices, starting at 0.</p>
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

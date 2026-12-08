"use client";

import { useMemo } from "react";
import {
  buildMonotonicStackSteps,
  buildStackDemoSteps,
} from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { StepControls, useStepper } from "./step-controls";

/**
 * Stack visualizer: a vertical pile, top at the top. Basic mode runs a
 * scripted push/pop/peek demo; monotonic mode runs next-greater-element
 * and fills in the result row as answers are found.
 */

export interface StackVisualizerConfig {
  mode: "basic" | "monotonic";
  initialValues: number[];
}

export function StackVisualizer({ config }: { config: StackVisualizerConfig }) {
  const steps = useMemo(() => {
    return config.mode === "monotonic"
      ? buildMonotonicStackSteps(config.initialValues)
      : buildStackDemoSteps(config.initialValues);
  }, [config]);
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];
  const shown = [...step.items].reverse();
  const variables = [
    simulationVariable("top", step.items[step.items.length - 1] ?? null),
    simulationVariable("size", step.items.length),
    simulationVariable("stack, top first", shown),
    ...(config.mode === "monotonic"
      ? [
          simulationVariable(
            "answers found",
            step.result.filter((value) => value !== null).length
          ),
        ]
      : []),
  ];

  return (
    <div>
      <div className="flex gap-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Stack (top first)</p>
          <div className="mt-2 flex w-28 flex-col gap-1">
            {shown.length === 0 ? (
              <p className="rounded-control border border-dashed border-border-strong px-3 py-2 text-sm text-muted ">
                Empty
              </p>
            ) : (
              shown.map((value, index) => (
                <div
                  key={`${index}-${value}`}
                  className={`rounded-control border px-3 py-2 text-center text-base font-semibold ${index === 0
                      ? "border-warning bg-warning-soft text-warning-soft-foreground"
                      : "border-border-strong bg-surface "
                    }`}
                >
                  {value}
                  {index === 0 ? <span className="ml-2 text-xs font-normal">← top</span> : null}
                </div>
              ))
            )}
          </div>
        </div>
        {config.mode === "monotonic" ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Next greater element</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {config.initialValues.map((value, index) => (
                <div key={index} className="flex w-12 flex-col items-center gap-1">
                  <div className="flex h-11 w-12 items-center justify-center rounded-control border border-border-strong bg-surface text-sm font-semibold ">
                    {value}
                  </div>
                  <div
                    className={`flex h-8 w-12 items-center justify-center rounded-control border text-sm font-semibold ${step.result[index] === null
                        ? "border-dashed border-border-strong text-faint "
                        : "border-success bg-success-soft text-success-soft-foreground"
                      }`}
                  >
                    {step.result[index] === null ? "?" : step.result[index]}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">Input on top, answer below (? = not found yet, -1 = none).</p>
          </div>
        ) : null}
      </div>
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

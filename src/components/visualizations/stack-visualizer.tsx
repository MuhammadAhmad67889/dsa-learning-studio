"use client";

import { useMemo } from "react";
import {
  buildMonotonicStackSteps,
  buildStackDemoSteps,
} from "@/lib/visualization-steps";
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

  return (
    <div>
      <div className="flex gap-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Stack (top first)</p>
          <div className="mt-2 flex w-28 flex-col gap-1">
            {shown.length === 0 ? (
              <p className="rounded-md border border-dashed border-zinc-300 px-3 py-2 text-sm text-zinc-500 dark:border-zinc-700">
                Empty
              </p>
            ) : (
              shown.map((value, index) => (
                <div
                  key={`${index}-${value}`}
                  className={`rounded-md border px-3 py-2 text-center text-base font-semibold ${
                    index === 0
                      ? "border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                      : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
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
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Next greater element</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {config.initialValues.map((value, index) => (
                <div key={index} className="flex w-12 flex-col items-center gap-1">
                  <div className="flex h-11 w-12 items-center justify-center rounded-md border border-zinc-300 bg-white text-sm font-semibold dark:border-zinc-700 dark:bg-zinc-900">
                    {value}
                  </div>
                  <div
                    className={`flex h-8 w-12 items-center justify-center rounded-md border text-sm font-semibold ${
                      step.result[index] === null
                        ? "border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-700"
                        : "border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100"
                    }`}
                  >
                    {step.result[index] === null ? "?" : step.result[index]}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-zinc-500">Input on top, answer below (? = not found yet, -1 = none).</p>
          </div>
        ) : null}
      </div>
      <StepControls stepper={stepper} label={step.label} />
    </div>
  );
}

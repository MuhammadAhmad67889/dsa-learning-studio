"use client";

import { useMemo } from "react";
import { buildQueueDemoSteps } from "@/lib/visualization-steps";
import { StepControls, useStepper } from "./step-controls";

/**
 * Queue visualizer: a horizontal line, front on the left. A scripted
 * demo enqueues and dequeues so the FIFO order is visible.
 */

export interface QueueVisualizerConfig {
  initialValues: number[];
}

export function QueueVisualizer({ config }: { config: QueueVisualizerConfig }) {
  const steps = useMemo(
    () => buildQueueDemoSteps(config.initialValues),
    [config]
  );
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {step.items.length === 0 ? (
          <p className="rounded-md border border-dashed border-zinc-300 px-3 py-2 text-sm text-zinc-500 dark:border-zinc-700">
            Empty queue
          </p>
        ) : (
          step.items.map((value, index) => (
            <span key={`${index}-${value}`} className="flex items-center gap-1.5">
              <span
                className={`flex h-12 w-12 flex-col items-center justify-center rounded-md border text-base font-semibold ${
                  index === 0
                    ? "border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                    : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                }`}
              >
                {value}
                {index === 0 ? <span className="text-[10px] font-normal">front</span> : null}
                {index === step.items.length - 1 ? <span className="text-[10px] font-normal">rear</span> : null}
              </span>
              {index < step.items.length - 1 ? (
                <span className="text-zinc-400" aria-hidden="true">→</span>
              ) : null}
            </span>
          ))
        )}
      </div>
      <StepControls stepper={stepper} label={step.label} />
    </div>
  );
}

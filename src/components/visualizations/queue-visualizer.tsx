"use client";

import { useMemo } from "react";
import { buildQueueDemoSteps } from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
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
  const variables = [
    simulationVariable("front", step.items[0] ?? null),
    simulationVariable("rear", step.items[step.items.length - 1] ?? null),
    simulationVariable("size", step.items.length),
    simulationVariable("queue", step.items),
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {step.items.length === 0 ? (
          <p className="rounded-control border border-dashed border-border-strong px-3 py-2 text-sm text-muted ">
            Empty queue
          </p>
        ) : (
          step.items.map((value, index) => (
            <span key={`${index}-${value}`} className="flex items-center gap-1.5">
              <span
                className={`flex h-12 w-12 flex-col items-center justify-center rounded-control border text-base font-semibold ${index === 0
                    ? "border-warning bg-warning-soft text-warning-soft-foreground"
                    : "border-border-strong bg-surface "
                  }`}
              >
                {value}
                {index === 0 ? <span className="text-[10px] font-normal">front</span> : null}
                {index === step.items.length - 1 ? <span className="text-[10px] font-normal">rear</span> : null}
              </span>
              {index < step.items.length - 1 ? (
                <span className="text-faint" aria-hidden="true">→</span>
              ) : null}
            </span>
          ))
        )}
      </div>
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

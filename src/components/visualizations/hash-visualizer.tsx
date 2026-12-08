"use client";

import { useMemo } from "react";
import { buildHashSteps } from "@/lib/visualization-steps";
import { StepControls, useStepper } from "./step-controls";

/**
 * Hash visualizer: buckets as rows. Each key is hashed to a bucket;
 * when a bucket already holds a key, the collision is visible as a
 * list growing inside that bucket.
 */

export interface HashVisualizerConfig {
  keys: string[];
  bucketCount: number;
}

export function HashVisualizer({ config }: { config: HashVisualizerConfig }) {
  const steps = useMemo(
    () => buildHashSteps(config.keys, config.bucketCount),
    [config]
  );
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];

  return (
    <div>
      <div className="space-y-1.5">
        {step.buckets.map((bucket, index) => {
          const isTarget = step.bucketIndex === index;
          return (
            <div key={index} className="flex items-center gap-3">
              <span className="w-16 text-right text-xs font-semibold text-zinc-500">
                bucket {index}
              </span>
              <div
                className={`flex min-h-10 flex-1 flex-wrap items-center gap-1.5 rounded-md border px-2 py-1.5 ${
                  isTarget
                    ? "border-amber-500 bg-amber-50 dark:bg-amber-950"
                    : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                {bucket.length === 0 ? (
                  <span className="text-xs text-zinc-400">empty</span>
                ) : (
                  bucket.map((key) => (
                    <span
                      key={key}
                      className={`rounded px-2 py-0.5 text-sm font-medium ${
                        step.currentKey === key
                          ? "bg-amber-500 text-white"
                          : "bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-100"
                      }`}
                    >
                      {key}
                    </span>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
      <StepControls stepper={stepper} label={step.label} />
    </div>
  );
}

"use client";

import { useMemo } from "react";
import { buildHashSteps } from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { StepControls, useStepper, VizLegend } from "./step-controls";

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
  const variables = [
    simulationVariable("key", step.currentKey),
    simulationVariable("bucket", step.bucketIndex),
    simulationVariable(
      "bucket contents",
      step.bucketIndex === null ? null : step.buckets[step.bucketIndex]
    ),
    simulationVariable(
      "inserted",
      step.buckets.reduce((count, bucket) => count + bucket.length, 0)
    ),
  ];

  return (
    <div>
      <div className="space-y-1.5">
        {step.buckets.map((bucket, index) => {
          const isTarget = step.bucketIndex === index;
          return (
            <div key={index} className="flex items-center gap-3">
              <span className="w-16 text-right text-xs font-semibold text-muted">
                bucket {index}
              </span>
              <div
                className={`flex min-h-10 flex-1 flex-wrap items-center gap-1.5 rounded-control border px-2 py-1.5 ${isTarget
                    ? "border-warning bg-warning-soft"
                    : "border-border"
                  }`}
              >
                {bucket.length === 0 ? (
                  <span className="text-xs text-faint">empty</span>
                ) : (
                  bucket.map((key) => (
                    <span
                      key={key}
                      className={`rounded px-2 py-0.5 text-sm font-medium ${step.currentKey === key
                          ? "bg-warning text-white"
                          : "bg-surface-muted text-foreground"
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
      <VizLegend
        items={[
          { swatchClass: "bg-warning-soft", label: "Target bucket" },
          { swatchClass: "bg-warning", label: "Key being inserted" },
        ]}
      />
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

"use client";

import { useMemo } from "react";
import {
  buildCycleDetectionSteps,
  buildLinkedListReverseSteps,
  buildLinkedListTraversalSteps,
} from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { StepControls, useStepper, VizLegend } from "./step-controls";

/**
 * Linked list visualizer: nodes as boxes joined by arrows. Traverse
 * walks the chain, reverse shows the flipped part growing, and cycle
 * runs the tortoise-and-hare detection.
 */

export interface LinkedListVisualizerConfig {
  mode: "traverse" | "reverse" | "cycle";
  initialValues: number[];
  loopBackIndex?: number;
}

function NodeRow({
  values,
  highlight,
  current,
  title,
  loopBackIndex,
}: {
  values: number[];
  highlight: number[];
  current: number;
  title: string;
  loopBackIndex?: number;
}) {
  if (values.length === 0) {
    return (
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</p>
        <p className="mt-1 text-sm text-muted">Empty — no nodes.</p>
      </div>
    );
  }
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {values.map((value, index) => (
          <span key={index} className="flex items-center gap-1">
            <span
              className={`flex h-11 min-w-11 items-center justify-center rounded-control border px-2 text-base font-semibold ${highlight.includes(index)
                  ? "border-warning bg-warning-soft text-warning-soft-foreground"
                  : current === index
                    ? "border-info bg-info-soft text-info-soft-foreground"
                    : "border-border-strong bg-surface "
                }`}
            >
              {value}
            </span>
            {index < values.length - 1 ? (
              <span className="text-faint" aria-hidden="true">→</span>
            ) : loopBackIndex !== undefined ? (
              <span className="text-xs font-medium text-danger">
                ↩ back to index {loopBackIndex}
              </span>
            ) : (
              <span className="text-xs text-muted">∅</span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LinkedListVisualizer({ config }: { config: LinkedListVisualizerConfig }) {
  const steps = useMemo(() => {
    switch (config.mode) {
      case "reverse":
        return buildLinkedListReverseSteps(config.initialValues);
      case "cycle":
        return buildCycleDetectionSteps(config.initialValues, config.loopBackIndex ?? 0);
      case "traverse":
      default:
        return buildLinkedListTraversalSteps(config.initialValues);
    }
  }, [config]);
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];
  const isCycle = config.mode === "cycle";
  const variables = [
    simulationVariable("mode", config.mode),
    simulationVariable("current index", step.current >= 0 ? step.current : null),
    simulationVariable(
      "current value",
      step.current >= 0 ? step.values[step.current] : null
    ),
    simulationVariable("highlighted", step.highlight),
    simulationVariable("shown nodes", step.values.length),
    simulationVariable("remaining nodes", step.extra.length),
  ];

  return (
    <div>
      <div className="space-y-3">
        <NodeRow
          values={step.values}
          highlight={step.highlight}
          current={step.current}
          title={config.mode === "reverse" ? "Reversed so far" : "List"}
          loopBackIndex={isCycle ? config.loopBackIndex : undefined}
        />
        {step.extra.length > 0 ? (
          <NodeRow values={step.extra} highlight={[]} current={-1} title="Still to flip" />
        ) : null}
      </div>
      <VizLegend
        items={[
          { swatchClass: "bg-warning-soft", label: "Highlighted node" },
          { swatchClass: "bg-info-soft", label: "Current node" },
        ]}
      />
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

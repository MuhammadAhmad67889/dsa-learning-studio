"use client";

import { useMemo } from "react";
import { buildTableFillSteps } from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { StepControls, useStepper, VizLegend } from "./step-controls";

/**
 * DP table visualizer: a grid that fills one cell at a time, row by
 * row, the way tabulation does. The current cell is amber; filled
 * cells show their values.
 */

export interface DpVisualizerConfig {
  finalTable: number[][];
  rowLabels?: string[];
  colLabels?: string[];
}

export function DpVisualizer({ config }: { config: DpVisualizerConfig }) {
  const steps = useMemo(
    () => buildTableFillSteps(config.finalTable),
    [config]
  );
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];
  const filledCount = step.filled.flat().filter(Boolean).length;
  const totalCells = step.filled.flat().length;
  const variables = [
    simulationVariable(
      "current cell",
      step.highlight ? `row ${step.highlight[0]}, col ${step.highlight[1]}` : null
    ),
    simulationVariable(
      "cell value",
      step.highlight
        ? config.finalTable[step.highlight[0]]?.[step.highlight[1]]
        : null
    ),
    simulationVariable("filled", `${filledCount} of ${totalCells}`),
  ];

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="border-collapse">
          <thead>
            <tr>
              <th className="p-1" />
              {(config.colLabels ?? config.finalTable[0].map((_, i) => String(i))).map((label) => (
                <th key={label} className="p-1 text-xs font-semibold text-muted">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {config.finalTable.map((row, r) => (
              <tr key={r}>
                <th className="p-1 pr-2 text-right text-xs font-semibold text-muted">
                  {(config.rowLabels ?? [])[r] ?? `row ${r}`}
                </th>
                {row.map((value, c) => {
                  const filled = step.filled[r]?.[c] ?? false;
                  const isCurrent =
                    step.highlight !== null &&
                    step.highlight[0] === r &&
                    step.highlight[1] === c;
                  return (
                    <td
                      key={c}
                      className={`h-11 w-14 border text-center text-base font-semibold ${isCurrent
                          ? "border-warning bg-warning-soft text-warning-soft-foreground"
                          : filled
                            ? "border-success bg-success-soft text-success-soft-foreground"
                            : "border-border text-faint"
                        }`}
                    >
                      {filled ? value : "·"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <VizLegend
        items={[
          { swatchClass: "bg-warning-soft", label: "Cell being filled" },
          { swatchClass: "bg-success-soft", label: "Already filled" },
        ]}
      />
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

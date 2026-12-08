"use client";

import { useMemo } from "react";
import { buildTableFillSteps } from "@/lib/visualization-steps";
import { StepControls, useStepper } from "./step-controls";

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

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="border-collapse">
          <thead>
            <tr>
              <th className="p-1" />
              {(config.colLabels ?? config.finalTable[0].map((_, i) => String(i))).map((label) => (
                <th key={label} className="p-1 text-xs font-semibold text-zinc-500">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {config.finalTable.map((row, r) => (
              <tr key={r}>
                <th className="p-1 pr-2 text-right text-xs font-semibold text-zinc-500">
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
                      className={`h-11 w-14 border text-center text-base font-semibold ${
                        isCurrent
                          ? "border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                          : filled
                            ? "border-zinc-300 bg-emerald-50 text-emerald-900 dark:border-zinc-700 dark:bg-emerald-950 dark:text-emerald-100"
                            : "border-zinc-200 text-zinc-300 dark:border-zinc-800"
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
      <StepControls stepper={stepper} label={step.label} />
    </div>
  );
}

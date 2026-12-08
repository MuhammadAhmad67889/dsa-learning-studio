"use client";

import { useMemo } from "react";
import {
  buildBfsSteps,
  buildDfsSteps,
  type AdjacencyList,
} from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { StepControls, useStepper, VizLegend } from "./step-controls";

/**
 * Graph visualizer: nodes on a circle, edges as lines, drawn with SVG.
 * Visited nodes fill green, the frontier (queue/stack) is outlined in
 * amber, and the current node is ringed. BFS and DFS come from the
 * lesson config.
 */

export interface GraphVisualizerConfig {
  mode: "bfs" | "dfs";
  nodes: string[];
  edges: [string, string][];
  start: string;
}

function buildAdjacency(nodes: string[], edges: [string, string][]): AdjacencyList {
  const adjacency: AdjacencyList = {};
  for (const node of nodes) {
    adjacency[node] = [];
  }
  for (const [from, to] of edges) {
    adjacency[from]?.push(to);
    adjacency[to]?.push(from);
  }
  return adjacency;
}

export function GraphVisualizer({ config }: { config: GraphVisualizerConfig }) {
  const adjacency = useMemo(
    () => buildAdjacency(config.nodes, config.edges),
    [config]
  );
  const steps = useMemo(
    () =>
      config.mode === "dfs"
        ? buildDfsSteps(adjacency, config.start)
        : buildBfsSteps(adjacency, config.start),
    [adjacency, config]
  );
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index];
  const variables = [
    simulationVariable("mode", config.mode.toUpperCase()),
    simulationVariable("current", step.current),
    simulationVariable("visited", step.visited),
    simulationVariable("frontier", step.frontier),
  ];

  const width = 420;
  const height = 300;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = 110;
  const positions = new Map<string, { x: number; y: number }>();
  config.nodes.forEach((node, index) => {
    const angle = (2 * Math.PI * index) / config.nodes.length - Math.PI / 2;
    positions.set(node, {
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
    });
  });

  return (
    <div>
      <div className="overflow-x-auto rounded-control border border-border">
        <svg width={width} height={height} role="img" aria-label={`Graph, ${config.mode.toUpperCase()} from ${config.start}`}>
          {config.edges.map(([from, to]) => {
            const a = positions.get(from)!;
            const b = positions.get(to)!;
            return (
              <line
                key={`${from}-${to}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="currentColor"
                className="text-border-strong"
                strokeWidth={2}
              />
            );
          })}
          {config.nodes.map((node) => {
            const pos = positions.get(node)!;
            const visited = step.visited.includes(node);
            const inFrontier = step.frontier.includes(node);
            const isCurrent = step.current === node;
            return (
              <g key={node}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isCurrent ? 24 : 20}
                  fill={visited ? "var(--success-soft)" : "var(--surface)"}
                  stroke={isCurrent ? "var(--warning)" : inFrontier ? "var(--accent)" : "var(--border-strong)"}
                  strokeWidth={isCurrent || inFrontier ? 3 : 2}
                />
                <text x={pos.x} y={pos.y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--foreground)">
                  {node}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="mt-2 text-sm text-muted">
        Visited: {step.visited.length > 0 ? step.visited.join(" → ") : "none yet"}
        {step.frontier.length > 0 ? ` · Waiting: ${step.frontier.join(", ")}` : ""}
      </p>
      <VizLegend
        items={[
          { swatchClass: "bg-warning-soft", label: "Current node (larger ring)" },
          { swatchClass: "bg-success-soft", label: "Visited" },
          { swatchClass: "bg-accent-soft", label: "Waiting in frontier" },
        ]}
      />
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

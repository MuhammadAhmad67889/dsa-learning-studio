"use client";

import { useMemo, useState } from "react";
import {
  buildTreeFromLevelOrder,
  buildTreeTraversalSteps,
  type TreeNode,
} from "@/lib/visualization-steps";
import { simulationVariable } from "@/lib/simulation";
import { StepControls, useStepper, VizLegend } from "./step-controls";

/**
 * Tree visualizer: the tree drawn as SVG circles and edges, laid out
 * by in-order position (x) and depth (y). The reader picks a traversal
 * order; visited nodes fill in one step at a time.
 */

export interface TreeVisualizerConfig {
  initialValues: (number | null)[];
}

type Traversal = "inorder" | "preorder" | "postorder" | "levelorder";

const TRAVERSALS: { id: Traversal; label: string }[] = [
  { id: "inorder", label: "In-order" },
  { id: "preorder", label: "Pre-order" },
  { id: "postorder", label: "Post-order" },
  { id: "levelorder", label: "Level-order" },
];

interface PlacedNode {
  value: number;
  x: number;
  y: number;
  depth: number;
  parent: PlacedNode | null;
}

function layoutTree(root: TreeNode | null): PlacedNode[] {
  const placed: PlacedNode[] = [];
  let nextX = 0;
  function walk(node: TreeNode | null, depth: number, parent: PlacedNode | null): PlacedNode | null {
    if (!node) {
      return null;
    }
    const placedNode: PlacedNode = { value: node.value, x: 0, y: depth, depth, parent };
    walk(node.left, depth + 1, placedNode);
    placedNode.x = nextX;
    nextX += 1;
    placed.push(placedNode);
    walk(node.right, depth + 1, placedNode);
    return placedNode;
  }
  walk(root, 0, null);
  return placed;
}

export function TreeVisualizer({ config }: { config: TreeVisualizerConfig }) {
  const [traversal, setTraversal] = useState<Traversal>("inorder");
  const root = useMemo(
    () => buildTreeFromLevelOrder(config.initialValues),
    [config]
  );
  const placed = useMemo(() => layoutTree(root), [root]);
  const steps = useMemo(
    () => buildTreeTraversalSteps(root, traversal),
    [root, traversal]
  );
  const stepper = useStepper(steps.length, traversal);
  const step = steps[stepper.index];
  const variables = [
    simulationVariable("traversal", traversal),
    simulationVariable("current", step.current),
    simulationVariable("visited", step.visitOrder),
    simulationVariable("visited count", step.visitOrder.length),
  ];

  const width = Math.max(320, placed.length * 72);
  const maxDepth = placed.reduce((max, node) => Math.max(max, node.depth), 0);
  const height = (maxDepth + 1) * 72 + 24;
  const nodeX = (node: PlacedNode): number => node.x * 72 + 40;
  const nodeY = (node: PlacedNode): number => node.y * 72 + 40;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Traversal order">
        {TRAVERSALS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setTraversal(option.id);
            }}
            aria-pressed={traversal === option.id}
            className={`min-h-11 rounded-control border px-3 py-1.5 text-sm font-medium ${traversal === option.id
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border-strong"
              }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-control border border-border">
        <svg width={width} height={height} role="img" aria-label={`Binary tree, ${traversal} traversal`}>
          {placed.map((node) =>
            node.parent ? (
              <line
                key={`edge-${node.value}`}
                x1={nodeX(node.parent)}
                y1={nodeY(node.parent)}
                x2={nodeX(node)}
                y2={nodeY(node)}
                stroke="currentColor"
                className="text-border-strong"
                strokeWidth={2}
              />
            ) : null
          )}
          {placed.map((node) => {
            const visited = step.visitOrder.includes(node.value);
            const isCurrent = step.current === node.value;
            return (
              <g key={node.value}>
                <circle
                  cx={nodeX(node)}
                  cy={nodeY(node)}
                  r={20}
                  fill={
                    isCurrent
                      ? "var(--warning-soft)"
                      : visited
                        ? "var(--success-soft)"
                        : "var(--surface)"
                  }
                  stroke={
                    isCurrent
                      ? "var(--warning)"
                      : visited
                        ? "var(--success)"
                        : "var(--border-strong)"
                  }
                  strokeWidth={2}
                />
                <text
                  x={nodeX(node)}
                  y={nodeY(node) + 5}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={700}
                  fill="var(--foreground)"
                >
                  {node.value}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="mt-2 text-sm text-muted">
        Visit order: {step.visitOrder.length > 0 ? step.visitOrder.join(" → ") : "none yet"}
      </p>
      <VizLegend
        items={[
          { swatchClass: "bg-warning-soft", label: "Current node" },
          { swatchClass: "bg-success-soft", label: "Visited" },
          { swatchClass: "bg-surface", label: "Not visited yet" },
        ]}
      />
      <StepControls stepper={stepper} label={step.label} labels={steps.map((item) => item.label)} variables={variables} />
    </div>
  );
}

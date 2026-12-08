"use client";

import type { VisualizationConfig } from "@/lib/lessons";
import { ArrayVisualizer } from "./array-visualizer";
import { DpVisualizer } from "./dp-visualizer";
import { GraphVisualizer } from "./graph-visualizer";
import { HashVisualizer } from "./hash-visualizer";
import { LinkedListVisualizer } from "./linked-list-visualizer";
import { QueueVisualizer } from "./queue-visualizer";
import { SortingVisualizer } from "./sorting-visualizer";
import { StackVisualizer } from "./stack-visualizer";
import { TreeVisualizer } from "./tree-visualizer";

/**
 * Picks the visualizer for a lesson from its visualization config.
 * A lesson without a config shows nothing — no placeholder is rendered.
 */

function asNumberArray(value: unknown): number[] {
  return Array.isArray(value)
    ? value.filter((item): item is number => typeof item === "number")
    : [];
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function LessonVisualizer({ config }: { config: VisualizationConfig | null }) {
  if (!config) {
    return null;
  }
  switch (config.kind) {
    case "array":
      return (
        <ArrayVisualizer
          config={{
            mode:
              config.mode === "binary-search" ||
              config.mode === "two-pointers" ||
              config.mode === "sliding-window" ||
              config.mode === "bubble"
                ? config.mode
                : "search",
            initialValues: asNumberArray(config.initialValues),
            target: typeof config.target === "number" ? config.target : undefined,
            windowSize: typeof config.windowSize === "number" ? config.windowSize : undefined,
          }}
        />
      );
    case "linked-list":
      return (
        <LinkedListVisualizer
          config={{
            mode:
              config.mode === "reverse" || config.mode === "cycle"
                ? config.mode
                : "traverse",
            initialValues: asNumberArray(config.initialValues),
            loopBackIndex:
              typeof config.loopBackIndex === "number" ? config.loopBackIndex : undefined,
          }}
        />
      );
    case "stack":
      return (
        <StackVisualizer
          config={{
            mode: config.mode === "monotonic" ? "monotonic" : "basic",
            initialValues: asNumberArray(config.initialValues),
          }}
        />
      );
    case "queue":
      return <QueueVisualizer config={{ initialValues: asNumberArray(config.initialValues) }} />;
    case "tree":
      return (
        <TreeVisualizer
          config={{
            initialValues: Array.isArray(config.initialValues)
              ? config.initialValues.filter(
                  (item): item is number | null =>
                    typeof item === "number" || item === null
                )
              : [],
          }}
        />
      );
    case "graph": {
      const edges = Array.isArray(config.edges)
        ? config.edges.filter(
            (edge): edge is [string, string] =>
              Array.isArray(edge) &&
              edge.length === 2 &&
              typeof edge[0] === "string" &&
              typeof edge[1] === "string"
          )
        : [];
      return (
        <GraphVisualizer
          config={{
            mode: config.mode === "dfs" ? "dfs" : "bfs",
            nodes: asStringArray(config.nodes),
            edges,
            start: typeof config.start === "string" ? config.start : "",
          }}
        />
      );
    }
    case "sorting":
      return (
        <SortingVisualizer
          config={{
            algorithm:
              config.algorithm === "insertion" ||
              config.algorithm === "selection" ||
              config.algorithm === "quick" ||
              config.algorithm === "merge"
                ? config.algorithm
                : "bubble",
            initialValues: asNumberArray(config.initialValues),
          }}
        />
      );
    case "hash":
      return (
        <HashVisualizer
          config={{
            keys: asStringArray(config.keys),
            bucketCount: typeof config.bucketCount === "number" ? config.bucketCount : 5,
          }}
        />
      );
    case "dp": {
      const finalTable = Array.isArray(config.finalTable)
        ? config.finalTable.map((row) => asNumberArray(row))
        : [[]];
      return (
        <DpVisualizer
          config={{
            finalTable,
            rowLabels: asStringArray(config.rowLabels),
            colLabels: asStringArray(config.colLabels),
          }}
        />
      );
    }
    default:
      return null;
  }
}

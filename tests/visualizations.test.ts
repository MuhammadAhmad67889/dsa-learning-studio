import { describe, expect, it } from "vitest";
import {
  buildBfsSteps,
  buildBinarySearchSteps,
  buildBubbleSortSteps,
  buildCycleDetectionSteps,
  buildDfsSteps,
  buildHashSteps,
  buildInsertionSortSteps,
  buildLinearSearchSteps,
  buildLinkedListReverseSteps,
  buildLinkedListTraversalSteps,
  buildMergeSortSteps,
  buildMonotonicStackSteps,
  buildQuickSortSteps,
  buildSelectionSortSteps,
  buildSlidingWindowSteps,
  buildTableFillSteps,
  buildTreeFromLevelOrder,
  buildTreeTraversalSteps,
  buildTwoPointerSteps,
  hashKey,
} from "../src/lib/visualization-steps";

function sorted(values: number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

describe("sorting step builders", () => {
  const input = [5, 2, 4, 6, 1, 3];
  const builders = [
    ["bubble", buildBubbleSortSteps],
    ["insertion", buildInsertionSortSteps],
    ["selection", buildSelectionSortSteps],
    ["quick", buildQuickSortSteps],
    ["merge", buildMergeSortSteps],
  ] as const;

  it.each(builders)("%s sort ends sorted", (_name, build) => {
    const steps = build(input);
    expect(steps.length).toBeGreaterThan(1);
    expect(steps[steps.length - 1].values).toEqual(sorted(input));
  });

  it("bubble sort on an already sorted array stops early", () => {
    const steps = buildBubbleSortSteps([1, 2, 3]);
    expect(steps[steps.length - 1].values).toEqual([1, 2, 3]);
    expect(steps.some((step) => step.label.includes("no swaps"))).toBe(true);
  });

  it("bubble sort swaps an out-of-order neighbour pair", () => {
    const steps = buildBubbleSortSteps([2, 1]);
    expect(steps.some((step) => step.swapped)).toBe(true);
    expect(steps[steps.length - 1].values).toEqual([1, 2]);
  });
});

describe("search step builders", () => {
  it("linear search finds the target and stops", () => {
    const steps = buildLinearSearchSteps([3, 1, 4, 1, 5], 4);
    expect(steps[steps.length - 1].highlight).toEqual([2]);
    expect(steps[steps.length - 1].label).toContain("found");
  });

  it("linear search reports a missing target", () => {
    const steps = buildLinearSearchSteps([3, 1, 4], 9);
    expect(steps[steps.length - 1].label).toContain("not in the array");
  });

  it("binary search finds the target by halving", () => {
    const steps = buildBinarySearchSteps([1, 3, 5, 7, 9, 11, 13], 7);
    expect(steps[steps.length - 1].highlight).toEqual([3]);
    // Fewer steps than a linear scan of 7 items.
    expect(steps.length).toBeLessThan(7);
  });

  it("binary search reports a missing target", () => {
    const steps = buildBinarySearchSteps([1, 3, 5, 7], 6);
    expect(steps[steps.length - 1].label).toContain("not in the array");
  });

  it("two pointers finds the pair that sums to the target", () => {
    const steps = buildTwoPointerSteps([1, 2, 4, 6, 8, 10], 10);
    const last = steps[steps.length - 1];
    expect(last.highlight).toEqual([1, 4]);
    expect(last.label).toContain("2 + 8 = 10");
  });

  it("sliding window ends with the largest window sum", () => {
    const steps = buildSlidingWindowSteps([2, 1, 5, 1, 3, 2], 3);
    expect(steps[steps.length - 1].label).toContain("9");
  });
});

describe("linked list step builders", () => {
  it("traversal visits every node in order", () => {
    const steps = buildLinkedListTraversalSteps([10, 20, 30, 40]);
    expect(steps).toHaveLength(5);
    expect(steps[4].current).toBe(3);
    expect(steps[4].label).toContain("null");
  });

  it("reverse ends with the values in reverse order", () => {
    const steps = buildLinkedListReverseSteps([1, 2, 3, 4, 5]);
    const last = steps[steps.length - 1];
    expect(last.values).toEqual([5, 4, 3, 2, 1]);
    expect(last.extra).toEqual([]);
    // The first flip moves 1 into the reversed part.
    expect(steps[1].values).toEqual([1]);
    expect(steps[1].extra).toEqual([2, 3, 4, 5]);
  });

  it("cycle detection meets the tortoise and hare inside the loop", () => {
    const steps = buildCycleDetectionSteps([1, 2, 3, 4], 1);
    expect(steps[steps.length - 1].label).toContain("they met");
    expect(steps[steps.length - 1].label).toContain("cycle");
  });
});

describe("stack step builders", () => {
  it("monotonic stack finds each next greater element", () => {
    const steps = buildMonotonicStackSteps([2, 1, 2, 4, 3]);
    const last = steps[steps.length - 1];
    expect(last.result).toEqual([4, 2, 4, null, null]);
  });

  it("monotonic stack on a decreasing array finds nothing", () => {
    const steps = buildMonotonicStackSteps([4, 3, 2, 1]);
    expect(steps[steps.length - 1].result).toEqual([null, null, null, null]);
  });
});

describe("tree step builders", () => {
  const root = buildTreeFromLevelOrder([4, 2, 6, 1, 3, 5, 7]);

  it("in-order visits a BST in sorted order", () => {
    const steps = buildTreeTraversalSteps(root, "inorder");
    expect(steps[steps.length - 1].visitOrder).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("pre-order visits the root first", () => {
    const steps = buildTreeTraversalSteps(root, "preorder");
    expect(steps[steps.length - 1].visitOrder).toEqual([4, 2, 1, 3, 6, 5, 7]);
  });

  it("post-order visits the root last", () => {
    const steps = buildTreeTraversalSteps(root, "postorder");
    expect(steps[steps.length - 1].visitOrder).toEqual([1, 3, 2, 5, 7, 6, 4]);
  });

  it("level-order visits row by row", () => {
    const steps = buildTreeTraversalSteps(root, "levelorder");
    expect(steps[steps.length - 1].visitOrder).toEqual([4, 2, 6, 1, 3, 5, 7]);
  });

  it("handles an empty tree", () => {
    const steps = buildTreeTraversalSteps(null, "inorder");
    expect(steps[steps.length - 1].visitOrder).toEqual([]);
  });
});

describe("graph step builders", () => {
  const adjacency = {
    A: ["B", "C"],
    B: ["A", "D", "E"],
    C: ["A", "F"],
    D: ["B"],
    E: ["B", "F"],
    F: ["C", "E"],
  };

  it("BFS visits level by level from the start", () => {
    const steps = buildBfsSteps(adjacency, "A");
    expect(steps[steps.length - 1].visited).toEqual([
      "A", "B", "C", "D", "E", "F",
    ]);
  });

  it("DFS goes deep before going wide", () => {
    const steps = buildDfsSteps(adjacency, "A");
    expect(steps[steps.length - 1].visited).toEqual([
      "A", "B", "D", "E", "F", "C",
    ]);
  });

  it("BFS and DFS both visit every reachable node once", () => {
    for (const build of [buildBfsSteps, buildDfsSteps]) {
      const visited = build(adjacency, "A")[build(adjacency, "A").length - 1].visited;
      expect(new Set(visited).size).toBe(6);
    }
  });
});

describe("hash and table step builders", () => {
  it("hashes colliding keys into the same bucket", () => {
    // "ab" and "ba" have the same character-code sum, so they collide.
    expect(hashKey("ab", 4)).toBe(hashKey("ba", 4));
    const steps = buildHashSteps(["ab", "ba", "cd", "dc"], 4);
    const last = steps[steps.length - 1];
    const collisionBucket = last.buckets[hashKey("ab", 4)];
    expect(collisionBucket).toContain("ab");
    expect(collisionBucket).toContain("ba");
    expect(steps.some((step) => step.label.includes("collision"))).toBe(true);
  });

  it("table fill ends with every cell filled and the answer bottom-right", () => {
    const steps = buildTableFillSteps([
      [1, 1, 1],
      [1, 2, 3],
      [1, 3, 6],
    ]);
    const last = steps[steps.length - 1];
    expect(last.filled.flat().every(Boolean)).toBe(true);
    expect(last.label).toContain("6");
  });
});

/**
 * Step builders for the lesson visualizations. Each builder takes the
 * starting data for a small algorithm and returns an array of snapshots
 * — one per step the reader can move through. The visualizer components
 * only render snapshots; all of the algorithm logic lives here, where
 * plain unit tests can check it without a browser.
 */

export interface ArrayStep {
  values: number[];
  highlight: number[];
  pointers: { index: number; label: string }[];
  label: string;
}

export interface SortStep {
  values: number[];
  compare: number[];
  swapped: boolean;
  sortedFrom: number;
  label: string;
}

export interface ListStep {
  values: number[];
  /** A second row, used by the reverse walk: the part not yet flipped. */
  extra: number[];
  current: number;
  highlight: number[];
  label: string;
}

export interface StackStep {
  items: number[];
  result: (number | null)[];
  label: string;
}

export interface QueueStep {
  items: number[];
  label: string;
}

export interface TreeNode {
  value: number;
  left: TreeNode | null;
  right: TreeNode | null;
}

export interface TreeStep {
  visitOrder: number[];
  current: number | null;
  label: string;
}

export interface GraphStep {
  visited: string[];
  frontier: string[];
  current: string | null;
  label: string;
}

export interface HashStep {
  buckets: string[][];
  currentKey: string | null;
  bucketIndex: number | null;
  label: string;
}

export interface TableStep {
  filled: boolean[][];
  highlight: [number, number] | null;
  label: string;
}

function arrayStep(
  values: number[],
  highlight: number[],
  pointers: { index: number; label: string }[],
  label: string
): ArrayStep {
  return { values: [...values], highlight, pointers, label };
}

/** Linear search: check each element in turn until the target is found. */
export function buildLinearSearchSteps(
  values: number[],
  target: number
): ArrayStep[] {
  const steps: ArrayStep[] = [
    arrayStep(values, [], [], `Looking for ${target}. Start at index 0.`),
  ];
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] === target) {
      steps.push(
        arrayStep(
          values,
          [i],
          [{ index: i, label: "found" }],
          `Index ${i} holds ${target} — found it.`
        )
      );
      return steps;
    }
    steps.push(
      arrayStep(
        values,
        [i],
        [{ index: i, label: "check" }],
        `Index ${i} holds ${values[i]}, not ${target}. Move on.`
      )
    );
  }
  steps.push(
    arrayStep(values, [], [], `${target} is not in the array.`)
  );
  return steps;
}

/** Binary search on a sorted array: halve the range every step. */
export function buildBinarySearchSteps(
  values: number[],
  target: number
): ArrayStep[] {
  const steps: ArrayStep[] = [
    arrayStep(
      values,
      [],
      [
        { index: 0, label: "lo" },
        { index: values.length - 1, label: "hi" },
      ],
      `Looking for ${target} in a sorted array. The answer, if any, is between lo and hi.`
    ),
  ];
  let lo = 0;
  let hi = values.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (values[mid] === target) {
      steps.push(
        arrayStep(
          values,
          [mid],
          [{ index: mid, label: "found" }],
          `Middle index ${mid} holds ${target} — found it.`
        )
      );
      return steps;
    }
    if (values[mid] < target) {
      steps.push(
        arrayStep(
          values,
          [mid],
          [
            { index: lo, label: "lo" },
            { index: mid, label: "mid" },
            { index: hi, label: "hi" },
          ],
          `${values[mid]} is smaller than ${target}, so the answer must be right of ${mid}. Move lo to ${mid + 1}.`
        )
      );
      lo = mid + 1;
    } else {
      steps.push(
        arrayStep(
          values,
          [mid],
          [
            { index: lo, label: "lo" },
            { index: mid, label: "mid" },
            { index: hi, label: "hi" },
          ],
          `${values[mid]} is larger than ${target}, so the answer must be left of ${mid}. Move hi to ${mid - 1}.`
        )
      );
      hi = mid - 1;
    }
  }
  steps.push(
    arrayStep(values, [], [], `lo passed hi — ${target} is not in the array.`)
  );
  return steps;
}

/** Two pointers on a sorted array, looking for a pair summing to target. */
export function buildTwoPointerSteps(
  values: number[],
  target: number
): ArrayStep[] {
  const steps: ArrayStep[] = [
    arrayStep(
      values,
      [],
      [
        { index: 0, label: "left" },
        { index: values.length - 1, label: "right" },
      ],
      `Looking for two numbers that add to ${target}. Start at both ends.`
    ),
  ];
  let left = 0;
  let right = values.length - 1;
  while (left < right) {
    const sum = values[left] + values[right];
    if (sum === target) {
      steps.push(
        arrayStep(
          values,
          [left, right],
          [
            { index: left, label: "left" },
            { index: right, label: "right" },
          ],
          `${values[left]} + ${values[right]} = ${target} — found the pair.`
        )
      );
      return steps;
    }
    if (sum < target) {
      steps.push(
        arrayStep(
          values,
          [left, right],
          [
            { index: left, label: "left" },
            { index: right, label: "right" },
          ],
          `${values[left]} + ${values[right]} = ${sum}, too small. Move left right to grow the sum.`
        )
      );
      left += 1;
    } else {
      steps.push(
        arrayStep(
          values,
          [left, right],
          [
            { index: left, label: "left" },
            { index: right, label: "right" },
          ],
          `${values[left]} + ${values[right]} = ${sum}, too big. Move right left to shrink the sum.`
        )
      );
      right -= 1;
    }
  }
  steps.push(arrayStep(values, [], [], `No pair adds to ${target}.`));
  return steps;
}

/** Sliding window: largest sum of any `windowSize` consecutive values. */
export function buildSlidingWindowSteps(
  values: number[],
  windowSize: number
): ArrayStep[] {
  const steps: ArrayStep[] = [];
  const size = Math.min(windowSize, values.length);
  let sum = 0;
  for (let i = 0; i < size; i += 1) {
    sum += values[i];
  }
  let best = sum;
  steps.push(
    arrayStep(
      values,
      values.map((_, i) => i).filter((i) => i < size),
      [
        { index: 0, label: "left" },
        { index: size - 1, label: "right" },
      ],
      `First window [0..${size - 1}] sums to ${sum}. Best so far: ${best}.`
    )
  );
  for (let right = size; right < values.length; right += 1) {
    sum += values[right] - values[right - size];
    const left = right - size + 1;
    if (sum > best) {
      best = sum;
    }
    const highlight = values
      .map((_, i) => i)
      .filter((i) => i >= left && i <= right);
    steps.push(
      arrayStep(
        values,
        highlight,
        [
          { index: left, label: "left" },
          { index: right, label: "right" },
        ],
        `Slide right: drop ${values[right - size]}, add ${values[right]}. Window sums to ${sum}. Best so far: ${best}.`
      )
    );
  }
  steps.push(
    arrayStep(
      values,
      [],
      [],
      `Done. The largest window sum is ${best}.`
    )
  );
  return steps;
}

function sortStep(
  values: number[],
  compare: number[],
  swapped: boolean,
  sortedFrom: number,
  label: string
): SortStep {
  return {
    values: [...values],
    compare,
    swapped,
    sortedFrom,
    label,
  };
}

/** Bubble sort: neighbours swap until the largest bubbles to the end. */
export function buildBubbleSortSteps(values: number[]): SortStep[] {
  const arr = [...values];
  const steps: SortStep[] = [
    sortStep(arr, [], false, arr.length, "Start: compare neighbours and swap any pair out of order."),
  ];
  for (let end = arr.length - 1; end > 0; end -= 1) {
    let swappedInPass = false;
    for (let i = 0; i < end; i += 1) {
      if (arr[i] > arr[i + 1]) {
        [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
        swappedInPass = true;
        steps.push(
          sortStep(
            arr,
            [i, i + 1],
            true,
            end + 1,
            `${arr[i + 1]} > ${arr[i]}, so swap them.`
          )
        );
      } else {
        steps.push(
          sortStep(
            arr,
            [i, i + 1],
            false,
            end + 1,
            `${arr[i]} <= ${arr[i + 1]}, so leave them.`
          )
        );
      }
    }
    if (!swappedInPass) {
      steps.push(
        sortStep(arr, [], false, 0, "A full pass made no swaps — the array is sorted.")
      );
      return steps;
    }
    steps.push(
      sortStep(
        arr,
        [],
        false,
        end,
        `Pass done: the largest remaining value is now at index ${end}.`
      )
    );
  }
  steps.push(sortStep(arr, [], false, 0, "Sorted."));
  return steps;
}

/** Insertion sort: grow the sorted prefix one card at a time. */
export function buildInsertionSortSteps(values: number[]): SortStep[] {
  const arr = [...values];
  const steps: SortStep[] = [
    sortStep(arr, [], false, arr.length, "Start: the first item alone is already sorted."),
  ];
  for (let i = 1; i < arr.length; i += 1) {
    const key = arr[i];
    let j = i - 1;
    steps.push(
      sortStep(arr, [i], false, arr.length, `Take ${key} at index ${i} and slide it left until it fits.`)
    );
    while (j >= 0 && arr[j] > key) {
      arr[j + 1] = arr[j];
      steps.push(
        sortStep(arr, [j, j + 1], true, arr.length, `${arr[j]} is bigger than ${key}, so shift it right.`)
      );
      j -= 1;
    }
    arr[j + 1] = key;
    steps.push(
      sortStep(arr, [j + 1], false, arr.length, `Place ${key} at index ${j + 1}.`)
    );
  }
  steps.push(sortStep(arr, [], false, 0, "Sorted."));
  return steps;
}

/** Selection sort: each pass picks the smallest of the rest. */
export function buildSelectionSortSteps(values: number[]): SortStep[] {
  const arr = [...values];
  const steps: SortStep[] = [
    sortStep(arr, [], false, arr.length, "Start: each pass finds the smallest remaining value."),
  ];
  for (let i = 0; i < arr.length - 1; i += 1) {
    let minIndex = i;
    for (let j = i + 1; j < arr.length; j += 1) {
      if (arr[j] < arr[minIndex]) {
        minIndex = j;
      }
      steps.push(
        sortStep(
          arr,
          [minIndex, j],
          false,
          i,
          `Compare ${arr[j]} with the smallest so far, ${arr[minIndex]}.`
        )
      );
    }
    if (minIndex !== i) {
      [arr[i], arr[minIndex]] = [arr[minIndex], arr[i]];
      steps.push(
        sortStep(arr, [i, minIndex], true, i, `Swap the smallest, ${arr[i]}, into index ${i}.`)
      );
    } else {
      steps.push(
        sortStep(arr, [i], false, i, `Index ${i} already holds the smallest. Nothing to swap.`)
      );
    }
  }
  steps.push(sortStep(arr, [], false, 0, "Sorted."));
  return steps;
}

/** Quick sort with the last element as pivot (Lomuto partition). */
export function buildQuickSortSteps(values: number[]): SortStep[] {
  const arr = [...values];
  const steps: SortStep[] = [
    sortStep(arr, [], false, arr.length, "Quick sort: pick a pivot, partition around it, then sort each side."),
  ];
  function partition(lo: number, hi: number): number {
    const pivot = arr[hi];
    let store = lo;
    steps.push(
      sortStep(arr, [hi], false, arr.length, `Pivot is ${pivot} at index ${hi}. Smaller values go left of it.`)
    );
    for (let i = lo; i < hi; i += 1) {
      if (arr[i] < pivot) {
        if (i !== store) {
          [arr[i], arr[store]] = [arr[store], arr[i]];
          steps.push(
            sortStep(arr, [i, store], true, arr.length, `${arr[store]} < ${pivot}, so move it to the small side at index ${store}.`)
          );
        } else {
          steps.push(
            sortStep(arr, [i], false, arr.length, `${arr[i]} < ${pivot} and is already on the small side.`)
          );
        }
        store += 1;
      } else {
        steps.push(
          sortStep(arr, [i], false, arr.length, `${arr[i]} >= ${pivot}, so it stays on the large side.`)
        );
      }
    }
    [arr[store], arr[hi]] = [arr[hi], arr[store]];
    steps.push(
      sortStep(arr, [store], true, arr.length, `Place the pivot ${pivot} at index ${store}. It is now in its final place.`)
    );
    return store;
  }
  function sort(lo: number, hi: number): void {
    if (lo >= hi) {
      return;
    }
    const pivotIndex = partition(lo, hi);
    sort(lo, pivotIndex - 1);
    sort(pivotIndex + 1, hi);
  }
  sort(0, arr.length - 1);
  steps.push(sortStep(arr, [], false, 0, "Sorted."));
  return steps;
}

/** Merge sort: split in half, sort each half, merge the sorted halves. */
export function buildMergeSortSteps(values: number[]): SortStep[] {
  const arr = [...values];
  const steps: SortStep[] = [
    sortStep(arr, [], false, arr.length, "Merge sort: split the array in half until each piece has one item, then merge back in order."),
  ];
  function merge(lo: number, mid: number, hi: number): void {
    const left = arr.slice(lo, mid + 1);
    const right = arr.slice(mid + 1, hi + 1);
    let i = 0;
    let j = 0;
    let k = lo;
    while (i < left.length && j < right.length) {
      if (left[i] <= right[j]) {
        arr[k] = left[i];
        i += 1;
      } else {
        arr[k] = right[j];
        j += 1;
      }
      steps.push(
        sortStep(arr, [k], false, arr.length, `Merge: write ${arr[k]} into index ${k} (the smaller front value).`)
      );
      k += 1;
    }
    while (i < left.length) {
      arr[k] = left[i];
      i += 1;
      steps.push(sortStep(arr, [k], false, arr.length, `Left side has ${arr[k]} left — copy it to index ${k}.`));
      k += 1;
    }
    while (j < right.length) {
      arr[k] = right[j];
      j += 1;
      steps.push(sortStep(arr, [k], false, arr.length, `Right side has ${arr[k]} left — copy it to index ${k}.`));
      k += 1;
    }
  }
  function sort(lo: number, hi: number): void {
    if (lo >= hi) {
      return;
    }
    const mid = Math.floor((lo + hi) / 2);
    sort(lo, mid);
    sort(mid + 1, hi);
    merge(lo, mid, hi);
  }
  sort(0, arr.length - 1);
  steps.push(sortStep(arr, [], false, 0, "Sorted."));
  return steps;
}

/** Walk a linked list node by node. */
export function buildLinkedListTraversalSteps(values: number[]): ListStep[] {
  const steps: ListStep[] = [
    { values, extra: [], current: -1, highlight: [], label: "Start at the head. Follow each next pointer in turn." },
  ];
  for (let i = 0; i < values.length; i += 1) {
    steps.push({
      values,
      extra: [],
      current: i,
      highlight: values.map((_, index) => index).filter((index) => index <= i),
      label: `At node ${i} (value ${values[i]}). ${i + 1 === values.length ? "Its next pointer is null — the end of the list." : "Follow its next pointer."}`,
    });
  }
  return steps;
}

/** Reverse a linked list in place, flipping one pointer per step. Each
 * step shows the reversed part so far and the part still to flip. */
export function buildLinkedListReverseSteps(values: number[]): ListStep[] {
  const steps: ListStep[] = [
    { values: [], extra: values, current: -1, highlight: [], label: "Three pointers: prev starts at null, current at the head. Nothing is reversed yet." },
  ];
  for (let i = 0; i < values.length; i += 1) {
    steps.push({
      values: values.slice(0, i + 1).reverse(),
      extra: values.slice(i + 1),
      current: i,
      highlight: [i],
      label: `Flip the pointer of the node holding ${values[i]} so it points at the previous node.`,
    });
  }
  steps.push({
    values: [...values].reverse(),
    extra: [],
    current: -1,
    highlight: values.map((_, index) => index),
    label: "Done. The old tail is the new head.",
  });
  return steps;
}

/** Floyd's cycle detection: tortoise moves one step, hare moves two. */
export function buildCycleDetectionSteps(
  values: number[],
  loopBackIndex: number
): ListStep[] {
  const steps: ListStep[] = [
    { values, extra: [], current: -1, highlight: [], label: "Tortoise moves one step, hare moves two. If they meet, there is a cycle." },
  ];
  // Simulate positions on a list whose tail links back to loopBackIndex.
  const length = values.length;
  const positionAfter = (start: number, moves: number): number => {
    let pos = start;
    for (let step = 0; step < moves; step += 1) {
      if (pos + 1 < length) {
        pos += 1;
      } else {
        pos = loopBackIndex;
      }
    }
    return pos;
  };
  let tortoise = 0;
  let hare = 0;
  let rounds = 0;
  while (rounds < length * 2 + 2) {
    tortoise = positionAfter(tortoise, 1);
    hare = positionAfter(hare, 2);
    rounds += 1;
    steps.push({
      values,
      extra: [],
      current: tortoise,
      highlight: [tortoise, hare],
      label:
        tortoise === hare
          ? `Round ${rounds}: tortoise and hare both at index ${tortoise} — they met, so there is a cycle.`
          : `Round ${rounds}: tortoise at index ${tortoise} (value ${values[tortoise]}), hare at index ${hare} (value ${values[hare]}).`,
    });
    if (tortoise === hare) {
      return steps;
    }
  }
  return steps;
}

/** A scripted stack demo: push, pop, and peek on the starting stack. */
export function buildStackDemoSteps(initial: number[]): StackStep[] {
  const steps: StackStep[] = [
    { items: [...initial], result: [], label: "Start with the stack as given. The top is on the right." },
  ];
  const items = [...initial];
  const push = (value: number): void => {
    items.push(value);
    steps.push({ items: [...items], result: [], label: `Push ${value} onto the top.` });
  };
  const pop = (): void => {
    const value = items.pop();
    steps.push({ items: [...items], result: [], label: `Pop ${value} off the top.` });
  };
  push(99);
  pop();
  push(42);
  steps.push({
    items: [...items],
    result: [],
    label: `Peek: the top is ${items[items.length - 1]}. Peek looks without removing.`,
  });
  pop();
  pop();
  steps.push({ items: [...items], result: [], label: "Done. Push and pop only ever touch the top." });
  return steps;
}

/** Next greater element with a monotonic stack. Result cells fill in
 * as each value's next greater element is found. */
export function buildMonotonicStackSteps(values: number[]): StackStep[] {
  const result: (number | null)[] = values.map(() => null);
  const stack: number[] = [];
  const steps: StackStep[] = [
    { items: [], result: [...result], label: "Walk left to right. The stack holds indexes whose next greater element is not found yet." },
  ];
  for (let i = 0; i < values.length; i += 1) {
    while (stack.length > 0 && values[stack[stack.length - 1]] < values[i]) {
      const index = stack.pop()!;
      result[index] = values[i];
      steps.push({
        items: stack.map((idx) => values[idx]),
        result: [...result],
        label: `${values[index]} at index ${index} is smaller than ${values[i]}, so its next greater element is ${values[i]}. Pop it.`,
      });
    }
    stack.push(i);
    steps.push({
      items: stack.map((idx) => values[idx]),
      result: [...result],
      label: `Push ${values[i]} (index ${i}). The stack stays in decreasing order from bottom to top.`,
    });
  }
  steps.push({
    items: stack.map((idx) => values[idx]),
    result: [...result],
    label: "Done. Anything left in the stack has no greater element to its right, so its answer stays -1.",
  });
  return steps;
}

/** A scripted queue demo: enqueue and dequeue in arrival order. */
export function buildQueueDemoSteps(initial: number[]): QueueStep[] {
  const steps: QueueStep[] = [
    { items: [...initial], label: "Start with the queue as given. The front is on the left." },
  ];
  const items = [...initial];
  items.push(4);
  steps.push({ items: [...items], label: "Enqueue 4: it joins at the back." });
  const first = items.shift();
  steps.push({ items: [...items], label: `Dequeue ${first}: the front leaves first.` });
  items.push(5);
  steps.push({ items: [...items], label: "Enqueue 5: it joins at the back." });
  const second = items.shift();
  steps.push({ items: [...items], label: `Dequeue ${second}: the next longest-waiting item leaves.` });
  steps.push({ items: [...items], label: "Done. Items always leave in the order they arrived." });
  return steps;
}

/** Builds a binary tree from a level-order array (null = missing child). */
export function buildTreeFromLevelOrder(values: (number | null)[]): TreeNode | null {
  if (values.length === 0 || values[0] === null || values[0] === undefined) {
    return null;
  }
  const root: TreeNode = { value: values[0], left: null, right: null };
  const queue: TreeNode[] = [root];
  let index = 1;
  while (index < values.length) {
    const node = queue.shift()!;
    const leftValue = values[index];
    index += 1;
    if (leftValue !== null && leftValue !== undefined) {
      node.left = { value: leftValue, left: null, right: null };
      queue.push(node.left);
    }
    if (index >= values.length) {
      break;
    }
    const rightValue = values[index];
    index += 1;
    if (rightValue !== null && rightValue !== undefined) {
      node.right = { value: rightValue, left: null, right: null };
      queue.push(node.right);
    }
  }
  return root;
}

function collectTreeValues(root: TreeNode | null, order: string): number[] {
  const result: number[] = [];
  function walk(node: TreeNode | null): void {
    if (!node) {
      return;
    }
    if (order === "preorder") {
      result.push(node.value);
    }
    walk(node.left);
    if (order === "inorder") {
      result.push(node.value);
    }
    walk(node.right);
    if (order === "postorder") {
      result.push(node.value);
    }
  }
  walk(root);
  return result;
}

/** Traversal steps: one step per visited node, in the chosen order. */
export function buildTreeTraversalSteps(
  root: TreeNode | null,
  order: "inorder" | "preorder" | "postorder" | "levelorder"
): TreeStep[] {
  const steps: TreeStep[] = [
    { visitOrder: [], current: null, label: `Start a ${order} traversal.` },
  ];
  if (!root) {
    steps.push({ visitOrder: [], current: null, label: "The tree is empty." });
    return steps;
  }
  let orderValues: number[];
  if (order === "levelorder") {
    orderValues = [];
    const queue: TreeNode[] = [root];
    while (queue.length > 0) {
      const node = queue.shift()!;
      orderValues.push(node.value);
      if (node.left) {
        queue.push(node.left);
      }
      if (node.right) {
        queue.push(node.right);
      }
    }
  } else {
    orderValues = collectTreeValues(root, order);
  }
  for (const value of orderValues) {
    const visited = orderValues.slice(0, orderValues.indexOf(value) + 1);
    steps.push({
      visitOrder: visited,
      current: value,
      label: `Visit ${value}. Visited so far: ${visited.join(", ")}.`,
    });
  }
  steps.push({
    visitOrder: orderValues,
    current: null,
    label: `Done. ${order} order: ${orderValues.join(", ")}.`,
  });
  return steps;
}

export type AdjacencyList = Record<string, string[]>;

/** BFS: visit level by level, showing the queue as it grows. */
export function buildBfsSteps(adjacency: AdjacencyList, start: string): GraphStep[] {
  const visited: string[] = [];
  const seen = new Set<string>([start]);
  const queue: string[] = [start];
  const steps: GraphStep[] = [
    { visited: [], frontier: [start], current: null, label: `Start at ${start}. Mark it seen and enqueue it.` },
  ];
  while (queue.length > 0) {
    const node = queue.shift()!;
    visited.push(node);
    const neighbours = (adjacency[node] ?? []).filter((n) => !seen.has(n));
    for (const neighbour of neighbours) {
      seen.add(neighbour);
      queue.push(neighbour);
    }
    steps.push({
      visited: [...visited],
      frontier: [...queue],
      current: node,
      label:
        neighbours.length > 0
          ? `Visit ${node}. Enqueue its new neighbours: ${neighbours.join(", ")}. Queue now: ${queue.join(", ") || "empty"}.`
          : `Visit ${node}. It has no new neighbours. Queue now: ${queue.join(", ") || "empty"}.`,
    });
  }
  steps.push({
    visited: [...visited],
    frontier: [],
    current: null,
    label: `Done. BFS order: ${visited.join(", ")}.`,
  });
  return steps;
}

/** DFS: go as deep as possible before backtracking. */
export function buildDfsSteps(adjacency: AdjacencyList, start: string): GraphStep[] {
  const visited: string[] = [];
  const seen = new Set<string>();
  const steps: GraphStep[] = [
    { visited: [], frontier: [start], current: null, label: `Start at ${start}.` },
  ];
  function visit(node: string, stack: string[]): void {
    seen.add(node);
    visited.push(node);
    steps.push({
      visited: [...visited],
      frontier: [...stack, node],
      current: node,
      label: `Visit ${node}. Its unvisited neighbours will be explored next, deepest first.`,
    });
    for (const neighbour of adjacency[node] ?? []) {
      if (!seen.has(neighbour)) {
        visit(neighbour, [...stack, node]);
      }
    }
  }
  visit(start, []);
  steps.push({
    visited: [...visited],
    frontier: [],
    current: null,
    label: `Done. DFS order: ${visited.join(", ")}.`,
  });
  return steps;
}

/** Simple string hash for the visualizer: sum of character codes. The
 * point is to show bucketing and collisions, not to hash well. */
export function hashKey(key: string, bucketCount: number): number {
  let total = 0;
  for (const char of key) {
    total += char.charCodeAt(0);
  }
  return total % bucketCount;
}

/** Insert keys one by one into buckets, showing collisions as they land. */
export function buildHashSteps(keys: string[], bucketCount: number): HashStep[] {
  const buckets: string[][] = Array.from({ length: bucketCount }, () => []);
  const steps: HashStep[] = [
    { buckets: buckets.map((b) => [...b]), currentKey: null, bucketIndex: null, label: `Empty table with ${bucketCount} buckets. Insert the keys one at a time.` },
  ];
  for (const key of keys) {
    const index = hashKey(key, bucketCount);
    const collided = buckets[index].length > 0;
    buckets[index].push(key);
    steps.push({
      buckets: buckets.map((b) => [...b]),
      currentKey: key,
      bucketIndex: index,
      label: collided
        ? `"${key}" hashes to bucket ${index}, which already holds ${buckets[index].slice(0, -1).join(", ")} — a collision. It joins the bucket's list.`
        : `"${key}" hashes to bucket ${index}. The bucket is empty, so it goes straight in.`,
    });
  }
  steps.push({
    buckets: buckets.map((b) => [...b]),
    currentKey: null,
    bucketIndex: null,
    label: "Done. Lookups hash the key and check only its bucket.",
  });
  return steps;
}

/** Fills a table cell by cell, row by row — the tabulation walk. */
export function buildTableFillSteps(finalTable: number[][]): TableStep[] {
  const rows = finalTable.length;
  const cols = finalTable[0]?.length ?? 0;
  const filled: boolean[][] = finalTable.map((row) => row.map(() => false));
  const steps: TableStep[] = [
    {
      filled: filled.map((row) => [...row]),
      highlight: null,
      label: "Start with an empty table. Fill it one cell at a time, smallest subproblem first.",
    },
  ];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      filled[r][c] = true;
      steps.push({
        filled: filled.map((row) => [...row]),
        highlight: [r, c],
        label: `Fill row ${r}, column ${c}: ${finalTable[r][c]}.`,
      });
    }
  }
  steps.push({
    filled: filled.map((row) => [...row]),
    highlight: null,
    label: `Done. The answer is the bottom-right cell: ${finalTable[rows - 1]?.[cols - 1]}.`,
  });
  return steps;
}


// The root layout reads the session cookie for the header, so this
// route renders per request instead of prerendering.
export const instant = false;
import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { Alert, Card, PageContainer, PageHeader } from "@/components/ui";

export const metadata = { title: "Cheatsheets" };

/**
 * /cheatsheets — quick reference for the eight modules. Complexity
 * figures are standard textbook reference values for the named
 * operations (average case where that is the usual quote), labelled
 * as reference, not as a guarantee for any specific input.
 */

interface ComplexityRow {
  operation: string;
  time: string;
  note: string;
}

interface Sheet {
  id: string;
  title: string;
  moduleSlug: string;
  summary: string;
  rows: ComplexityRow[];
  snippetTitle: string;
  snippet: string;
}

const SHEETS: Sheet[] = [
  {
    id: "arrays",
    title: "Arrays & strings",
    moduleSlug: "arrays-and-strings",
    summary:
      "Index access is the superpower; inserting or deleting in the middle shifts everything after it.",
    rows: [
      { operation: "Read or write by index", time: "O(1)", note: "Address is computed from the index" },
      { operation: "Search (unsorted)", time: "O(n)", note: "Linear scan" },
      { operation: "Insert/delete at end", time: "O(1) amortized", note: "Occasional resize copy" },
      { operation: "Insert/delete in middle", time: "O(n)", note: "Elements shift" },
    ],
    snippetTitle: "Two pointers on a sorted array",
    snippet: `function twoSumSorted(numbers, target) {
  let left = 0;
  let right = numbers.length - 1;
  while (left < right) {
    const sum = numbers[left] + numbers[right];
    if (sum === target) return [left, right];
    if (sum < target) left += 1;
    else right -= 1;
  }
  return [];
}`,
  },
  {
    id: "linked-lists",
    title: "Linked lists",
    moduleSlug: "linked-lists",
    summary:
      "Nodes chained by pointers: cheap inserts once you are at the spot, no random access to get there.",
    rows: [
      { operation: "Access by position", time: "O(n)", note: "Walk from the head" },
      { operation: "Insert/delete at head", time: "O(1)", note: "Rewire one pointer" },
      { operation: "Insert/delete after a known node", time: "O(1)", note: "No shifting" },
      { operation: "Search", time: "O(n)", note: "Linear scan" },
    ],
    snippetTitle: "Reverse a singly linked list",
    snippet: `function reverseList(head) {
  let previous = null;
  let current = head;
  while (current !== null) {
    const next = current.next;
    current.next = previous;
    previous = current;
    current = next;
  }
  return previous;
}`,
  },
  {
    id: "stacks-queues",
    title: "Stacks & queues",
    moduleSlug: "stacks-and-queues",
    summary:
      "Stack is last-in-first-out; queue is first-in-first-out. Both are about restricting where you may touch.",
    rows: [
      { operation: "Stack push / pop / peek", time: "O(1)", note: "Top only" },
      { operation: "Queue enqueue / dequeue", time: "O(1)", note: "With head and tail pointers" },
      { operation: "Search either", time: "O(n)", note: "Not what they are for" },
    ],
    snippetTitle: "Valid brackets with a stack",
    snippet: `function isValid(text) {
  const pairs = { ")": "(", "]": "[", "}": "{" };
  const stack = [];
  for (const char of text) {
    if (char === "(" || char === "[" || char === "{") {
      stack.push(char);
    } else if (stack.pop() !== pairs[char]) {
      return false;
    }
  }
  return stack.length === 0;
}`,
  },
  {
    id: "trees",
    title: "Trees",
    moduleSlug: "trees",
    summary:
      "A balanced binary search tree halves the search space each step; an unbalanced one degenerates to a list.",
    rows: [
      { operation: "BST search/insert/delete (balanced)", time: "O(log n)", note: "Average case" },
      { operation: "BST search/insert/delete (worst)", time: "O(n)", note: "Degenerate, list-shaped tree" },
      { operation: "Any full traversal", time: "O(n)", note: "Visits every node once" },
      { operation: "Heap insert / extract-min", time: "O(log n)", note: "Bubble up / sink down" },
      { operation: "Heap peek", time: "O(1)", note: "Root holds the extreme" },
    ],
    snippetTitle: "Maximum depth, recursively",
    snippet: `function maxDepth(root) {
  if (root === null) return 0;
  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}`,
  },
  {
    id: "graphs",
    title: "Graphs",
    moduleSlug: "graphs",
    summary:
      "Breadth-first search explores level by level (shortest path in unweighted graphs); depth-first dives deep first.",
    rows: [
      { operation: "BFS / DFS", time: "O(V + E)", note: "Every vertex and edge once" },
      { operation: "BFS shortest path (unweighted)", time: "O(V + E)", note: "First visit is shortest" },
      { operation: "Topological sort", time: "O(V + E)", note: "DAGs only" },
    ],
    snippetTitle: "Breadth-first search skeleton",
    snippet: `function bfs(graph, start) {
  const visited = new Set([start]);
  const queue = [start];
  const order = [];
  while (queue.length > 0) {
    const node = queue.shift();
    order.push(node);
    for (const next of graph[node] ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return order;
}`,
  },
  {
    id: "sorting-searching",
    title: "Sorting & searching",
    moduleSlug: "sorting-and-searching",
    summary:
      "Comparison sorts cannot beat O(n log n) in general; binary search needs sorted input and halves the range each step.",
    rows: [
      { operation: "Binary search", time: "O(log n)", note: "Sorted input required" },
      { operation: "Merge sort / heap sort", time: "O(n log n)", note: "Guaranteed" },
      { operation: "Quick sort", time: "O(n log n) average", note: "O(n²) worst case" },
      { operation: "Insertion sort", time: "O(n²)", note: "Fast on nearly sorted input" },
    ],
    snippetTitle: "Binary search",
    snippet: `function binarySearch(numbers, target) {
  let low = 0;
  let high = numbers.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (numbers[mid] === target) return mid;
    if (numbers[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}`,
  },
  {
    id: "hashing",
    title: "Hashing",
    moduleSlug: "hashing",
    summary:
      "A hash function turns a key into a bucket index; collisions share a bucket, so a good spread keeps lookups fast.",
    rows: [
      { operation: "Insert / lookup / delete", time: "O(1) average", note: "With a reasonable load factor" },
      { operation: "Worst case (all collide)", time: "O(n)", note: "One long bucket list" },
    ],
    snippetTitle: "Counting with a map",
    snippet: `function countFrequencies(values) {
  const counts = new Map();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}`,
  },
  {
    id: "dynamic-programming",
    title: "Dynamic programming",
    moduleSlug: "dynamic-programming",
    summary:
      "Solve each subproblem once and reuse the answer: memoization top-down, tabulation bottom-up.",
    rows: [
      { operation: "Memoized recursion", time: "O(states × work per state)", note: "Each state computed once" },
      { operation: "Tabulation", time: "O(states × work per state)", note: "Same states, filled in order" },
      { operation: "Space", time: "O(states)", note: "Often reducible to the last row" },
    ],
    snippetTitle: "Climbing stairs, tabulated",
    snippet: `function climbStairs(n) {
  if (n <= 2) return n;
  let previous = 1;
  let current = 2;
  for (let step = 3; step <= n; step += 1) {
    const next = previous + current;
    previous = current;
    current = next;
  }
  return current;
}`,
  },
];

export default function CheatsheetsPage() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Cheatsheets"
        title="Quick reference"
        description="One sheet per module: the operations that matter, their standard complexity, and a small snippet you can copy."
      />
      <div className="mt-6">
        <Alert tone="info" title="How to read the complexity figures">
          These are standard textbook reference values for the named
          operations — average case where that is the usual quote. They
          describe growth as input size increases, not a guaranteed
          runtime for any specific input or machine.
        </Alert>
      </div>

      <nav aria-label="Cheatsheet sections" className="mt-8">
        <ul className="flex flex-wrap gap-2">
          {SHEETS.map((sheet) => (
            <li key={sheet.id}>
              <a
                href={`#${sheet.id}`}
                className="inline-flex min-h-11 items-center rounded-control border border-border-strong bg-surface px-3 py-2 text-sm font-medium hover:bg-surface-muted"
              >
                {sheet.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8 space-y-8">
        {SHEETS.map((sheet) => (
          <section
            key={sheet.id}
            id={sheet.id}
            aria-label={`${sheet.title} cheatsheet`}
            className="scroll-mt-24"
          >
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <h2 className="text-xl font-semibold">{sheet.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-muted">
                    {sheet.summary}
                  </p>
                </div>
                <Link
                  href={`/lessons#module-${sheet.moduleSlug}`}
                  className="text-sm font-medium hover:underline"
                >
                  Open the module →
                </Link>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
                  <caption className="sr-only">
                    Standard complexity reference for {sheet.title}
                  </caption>
                  <thead>
                    <tr className="border-b border-border-strong">
                      <th scope="col" className="py-2 pr-4 font-semibold">
                        Operation
                      </th>
                      <th scope="col" className="py-2 pr-4 font-semibold">
                        Time
                      </th>
                      <th scope="col" className="py-2 font-semibold">
                        Note
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.rows.map((row) => (
                      <tr key={row.operation} className="border-b border-border">
                        <th scope="row" className="py-2.5 pr-4 font-medium">
                          {row.operation}
                        </th>
                        <td className="py-2.5 pr-4 font-mono whitespace-nowrap">
                          {row.time}
                        </td>
                        <td className="py-2.5 text-muted">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold">{sheet.snippetTitle}</h3>
                  <CopyButton text={sheet.snippet} label={sheet.snippetTitle} />
                </div>
                <pre className="mt-2 overflow-x-auto rounded-control bg-code-background p-4 font-mono text-sm leading-6 text-code-foreground">
                  {sheet.snippet}
                </pre>
              </div>
            </Card>
          </section>
        ))}
      </div>
    </PageContainer>
  );
}

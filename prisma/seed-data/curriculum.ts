import type { Prisma } from "@prisma/client";

// Curriculum for DSA Learning Studio: 8 modules, 24 lessons.
// Every lesson carries real teaching content (explanation steps with
// plain-English paragraphs), a visualization config, one coding problem
// with visible and hidden test cases, and one 5-question quiz.
//
// Step shape: { title, paragraphs }. Visualization shape depends on the
// kind: "array" | "linked-list" | "stack" | "queue" | "tree" | "graph" |
// "sorting" | "hash" | "dp". The lesson page picks the visualizer from
// this config.

export type LessonSeed = {
  slug: string;
  title: string;
  description: string;
  order: number;
  durationMinutes: number;
  content?: Prisma.InputJsonValue;
  problem?: ProblemSeed;
  quiz?: QuizQuestionSeed[];
};

export type ProblemSeed = {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  starterCode: string;
  language: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  testCases: TestCaseSeed[];
};

export type TestCaseSeed = {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  order: number;
};

export type QuizQuestionSeed = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  order: number;
};

export type ModuleSeed = {
  slug: string;
  title: string;
  description: string;
  order: number;
  lessons: LessonSeed[];
};

export const modules: ModuleSeed[] = [
  {
    slug: "arrays-and-strings",
    title: "Arrays & Strings",
    description:
      "The most used structure in programming: contiguous memory, index access, and the patterns that build on it.",
    order: 1,
    lessons: [
      {
        slug: "arrays-the-basics",
        title: "Arrays: The Basics",
        description:
          "What an array is, how indexing works, and why reading one element costs the same no matter where it sits.",
        order: 1,
        durationMinutes: 20,
        content: {
          steps: [
            {
              title: "An array is a row of boxes",
              paragraphs: [
                "An array stores items side by side in memory, one after another. Each box has a number called its index, starting at 0. The first box is index 0, the second is index 1, and so on.",
                "Because the boxes sit next to each other, the computer knows exactly where each one lives. There is no searching to find a box — its address is worked out from its index.",
              ],
            },
            {
              title: "Reading is instant",
              paragraphs: [
                "The computer can jump straight to any index with one small calculation: start address plus index times item size. Reading arr[3] costs the same as reading arr[0].",
                "That is O(1) time, which means constant time: the cost does not grow as the array grows. An array with a million items reads one element just as fast as an array with ten.",
              ],
            },
            {
              title: "Writing to a known index is instant too",
              paragraphs: [
                "Changing the value at an index you already know is also O(1). You are overwriting one box, not moving anything.",
                "This is why arrays are the default choice when you need to read and update items by position. The trade-off comes when the position itself has to change.",
              ],
            },
            {
              title: "Inserting in the middle is slow",
              paragraphs: [
                "Inserting at the start or middle means shifting every box after it one place to the right, to make room. In the worst case that is O(n) work, where n is the number of items.",
                "Deleting from the middle has the same problem in reverse: everything after the gap shifts left. If you insert and delete in the middle often, a linked list may fit better.",
              ],
            },
            {
              title: "Strings are arrays of characters",
              paragraphs: [
                "A string is an array whose boxes hold characters. That is why indexing, slicing, and scanning a string behave exactly like the same operations on an array.",
                "Most string problems are array problems in disguise. If you can solve a problem on an array of numbers, you can usually solve the same problem on a string by treating each character as an element.",
              ],
            },
          ],
          visualization: {
            kind: "array",
            mode: "search",
            initialValues: [3, 1, 4, 1, 5],
            target: 4,
          },
        },
        problem: {
          slug: "reverse-an-array",
          title: "Reverse an Array",
          description:
            "Given an array of integers, return a new array with the elements in reverse order. Do not use a built-in reverse function; write the loop yourself.",
          difficulty: "easy",
          starterCode:
            "function reverseArray(arr) {\n  // Write your solution here.\n  // Return a new array with the elements reversed.\n}\n\nmodule.exports = reverseArray;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[1, 2, 3, 4, 5]", expectedOutput: "[5, 4, 3, 2, 1]", isHidden: false, order: 1 },
            { input: "[7]", expectedOutput: "[7]", isHidden: false, order: 2 },
            { input: "[]", expectedOutput: "[]", isHidden: false, order: 3 },
            { input: "[10, -3, 0, 42]", expectedOutput: "[42, 0, -3, 10]", isHidden: true, order: 4 },
            { input: "[1, 1, 2, 2, 3]", expectedOutput: "[3, 2, 2, 1, 1]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What is the index of the first element in an array?",
            options: ["1", "0", "-1", "It depends on the language"],
            correctIndex: 1,
            explanation: "Arrays are zero-indexed: the first element lives at index 0.",
            order: 1,
          },
          {
            question: "What is the time complexity of reading arr[i] when i is already known?",
            options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
            correctIndex: 2,
            explanation:
              "The computer calculates the address directly, so reading any known index is constant time, O(1).",
            order: 2,
          },
          {
            question: "Why is inserting at the start of an array expensive?",
            options: [
              "The array must be copied to a new location",
              "Every existing element shifts one place to the right",
              "The first element is read-only",
              "Indexes have to be renumbered by hand",
            ],
            correctIndex: 1,
            explanation:
              "Inserting at the start forces every element after it to shift, which is O(n) work in the worst case.",
            order: 3,
          },
          {
            question: "A string is best described as what?",
            options: [
              "A linked list of words",
              "An array of characters",
              "A hash table of letters",
              "A tree of sentences",
            ],
            correctIndex: 1,
            explanation:
              "A string is an array whose elements are characters, so indexing and scanning behave like array operations.",
            order: 4,
          },
          {
            question: "An array holds 1000 numbers. How many steps does reading the 999th element take, compared with reading the 1st?",
            options: [
              "About 999 times more",
              "About twice as many",
              "The same number of steps",
              "It depends on the values stored",
            ],
            correctIndex: 2,
            explanation:
              "Index access is O(1): the address is computed, not searched, so position does not change the cost.",
            order: 5,
          },
        ],
      },
      {
        slug: "two-pointers",
        title: "Two Pointers",
        description:
          "Two indexes walking toward each other (or together) to solve pair problems in one pass.",
        order: 2,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "Two indexes instead of two loops",
              paragraphs: [
                "Many array problems ask about pairs: two numbers that add up to a target, or two ends that need comparing. The beginner approach uses a loop inside a loop, checking every pair — that is O(n²) work.",
                "Two pointers replace the inner loop with a second index. The two indexes move through the array together, and each step rules out a whole group of pairs at once.",
              ],
            },
            {
              title: "Opposite ends for sorted arrays",
              paragraphs: [
                "When the array is sorted, put one pointer at the start and one at the end. If their sum is too small, move the left pointer right to get a bigger sum. If it is too big, move the right pointer left.",
                "Every move discards all the pairs that included the pointer you just moved, because the array is sorted and those pairs can only be worse. That is why the whole scan finishes in one pass, O(n).",
              ],
            },
            {
              title: "Same direction for filtering in place",
              paragraphs: [
                "Sometimes both pointers move left to right. One pointer (the writer) marks where the next kept item goes; the other (the reader) scans ahead looking for items worth keeping.",
                "Removing duplicates from a sorted array works this way: the reader walks the array, and the writer only moves when the reader finds a value different from the last one kept. No extra array is needed.",
              ],
            },
            {
              title: "Why it is fast",
              paragraphs: [
                "Each pointer moves at most n steps, and each step does constant work. Two pointers walking an array of n items therefore take O(n) time and O(1) extra space.",
                "Compare that with the nested-loop version at O(n²). On an array of 10,000 items, that is the difference between 10,000 steps and 100,000,000 steps.",
              ],
            },
            {
              title: "When two pointers do not work",
              paragraphs: [
                "The opposite-ends version needs a sorted array, because it relies on the order to know which pointer to move. On an unsorted array it cannot tell whether a sum is too big or too small.",
                "If the array is unsorted, either sort it first (O(n log n)) or reach for a different tool, such as a hash map. The pattern is a choice, not a reflex.",
              ],
            },
          ],
          visualization: {
            kind: "array",
            mode: "two-pointers",
            initialValues: [1, 2, 4, 6, 8, 10],
            target: 10,
          },
        },
        problem: {
          slug: "two-sum-sorted",
          title: "Two Sum II (Sorted Array)",
          description:
            "Given a sorted array of integers (in increasing order) and a target number, find two numbers that add up to the target and return their positions as 1-based indexes, [left, right]. There is exactly one solution. Use the two-pointer technique: do not use a nested loop.",
          difficulty: "easy",
          starterCode:
            "function twoSumSorted(numbers, target) {\n  // Write your solution here.\n  // Return [left, right] using 1-based indexes.\n}\n\nmodule.exports = twoSumSorted;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[2, 7, 11, 15], 9]", expectedOutput: "[1, 2]", isHidden: false, order: 1 },
            { input: "[[2, 3, 4], 6]", expectedOutput: "[1, 3]", isHidden: false, order: 2 },
            { input: "[[-1, 0], -1]", expectedOutput: "[1, 2]", isHidden: false, order: 3 },
            { input: "[[1, 2, 4, 6, 8, 10], 9]", expectedOutput: "[1, 5]", isHidden: true, order: 4 },
            { input: "[[5, 25, 75], 100]", expectedOutput: "[2, 3]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In the opposite-ends two-pointer technique, where do the pointers start?",
            options: [
              "Both at the start",
              "Both at the end",
              "One at the start, one at the end",
              "One in the middle, one at the end",
            ],
            correctIndex: 2,
            explanation:
              "One pointer starts at the left end and the other at the right end, and they walk toward each other.",
            order: 1,
          },
          {
            question: "The array is sorted and the sum of the two pointed values is smaller than the target. What do you do?",
            options: [
              "Move the right pointer left",
              "Move the left pointer right",
              "Move both pointers inward",
              "Stop and report no solution",
            ],
            correctIndex: 1,
            explanation:
              "A sum that is too small needs a bigger value, and the left pointer is the only one that can grow by moving right.",
            order: 2,
          },
          {
            question: "What is the time complexity of the two-pointer scan on a sorted array?",
            options: ["O(n²)", "O(n log n)", "O(n)", "O(1)"],
            correctIndex: 2,
            explanation:
              "Each pointer moves at most n steps, so the scan is linear, O(n), with O(1) extra space.",
            order: 3,
          },
          {
            question: "Which of these problems fits the same-direction (reader/writer) two-pointer pattern?",
            options: [
              "Finding two numbers that sum to a target",
              "Removing duplicates from a sorted array in place",
              "Reversing a string",
              "Checking whether a number is prime",
            ],
            correctIndex: 1,
            explanation:
              "The reader scans ahead while the writer marks where the next kept value goes — the classic in-place duplicate removal.",
            order: 4,
          },
          {
            question: "Why does the opposite-ends technique need a sorted array?",
            options: [
              "Sorting makes the pointers move faster",
              "Only a sorted array can be indexed",
              "The decision of which pointer to move relies on the order of the values",
              "Unsorted arrays cannot hold pairs",
            ],
            correctIndex: 2,
            explanation:
              "You only know a sum is too small or too big — and therefore which pointer to move — because the values are ordered.",
            order: 5,
          },
        ],
      },
      {
        slug: "sliding-window",
        title: "Sliding Window",
        description:
          "A window that grows and shrinks over an array to solve substring and subarray problems in linear time.",
        order: 3,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "A window is a range with two ends",
              paragraphs: [
                "A sliding window is just a range of the array, marked by a left edge and a right edge. Everything inside the range is the current window; everything outside is ignored for now.",
                "Instead of checking every possible range (which would be O(n²)), you move the two edges. The right edge grows the window, the left edge shrinks it, and each edge moves at most n steps.",
              ],
            },
            {
              title: "Grow the right edge, shrink the left",
              paragraphs: [
                "The usual rhythm is: move the right edge one step, add the new item to the window, then while the window breaks the rule (too long, too big a sum, a repeated character), move the left edge until the rule holds again.",
                "Because the left edge never moves backwards, each item enters the window once and leaves once. The whole scan is O(n).",
              ],
            },
            {
              title: "Fixed windows versus variable windows",
              paragraphs: [
                "Some problems fix the window size: the largest sum of any k consecutive numbers. There the window slides one step at a time, dropping the leftmost item and adding the new rightmost one.",
                "Other problems let the size vary: the longest substring without a repeated character. There the window grows as far as it can, then shrinks just enough to fix the problem.",
              ],
            },
            {
              title: "Keep a running total, not a recount",
              paragraphs: [
                "Recomputing the window's sum (or count, or set) from scratch at every step would throw away the speed you just gained. Keep the value up to date as the edges move: add when the right edge advances, subtract when the left edge advances.",
                "For the longest-substring problem, the running state is a set of the characters currently in the window. Adding and removing a character from a set is O(1), so the whole algorithm stays linear.",
              ],
            },
            {
              title: "The classic mistake: moving the left edge too far",
              paragraphs: [
                "When a duplicate appears, the left edge must jump past the previous copy of that character — not all the way to the right edge, and not one step at a time in a way that forgets earlier characters.",
                "The standard fix is to remember the last index where each character was seen. When a repeat shows up inside the window, set the left edge to one past that stored index.",
              ],
            },
          ],
          visualization: {
            kind: "array",
            mode: "sliding-window",
            initialValues: [2, 1, 5, 1, 3, 2],
            windowSize: 3,
          },
        },
        problem: {
          slug: "longest-substring-without-repeating",
          title: "Longest Substring Without Repeating Characters",
          description:
            "Given a string, return the length of the longest substring that contains no repeated character. A substring is a run of consecutive characters. Use a sliding window: grow the right edge and shrink the left edge whenever a character repeats.",
          difficulty: "medium",
          starterCode:
            "function lengthOfLongestSubstring(s) {\n  // Write your solution here.\n  // Return the length of the longest substring with no repeats.\n}\n\nmodule.exports = lengthOfLongestSubstring;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "\"abcabcbb\"", expectedOutput: "3", isHidden: false, order: 1 },
            { input: "\"bbbbb\"", expectedOutput: "1", isHidden: false, order: 2 },
            { input: "\"\"", expectedOutput: "0", isHidden: false, order: 3 },
            { input: "\"pwwkew\"", expectedOutput: "3", isHidden: true, order: 4 },
            { input: "\"dvdf\"", expectedOutput: "3", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In a sliding window, what do the two edges do?",
            options: [
              "Both move left to right, never backwards",
              "The left edge moves right, the right edge moves left",
              "Both jump to random positions",
              "Only the right edge ever moves",
            ],
            correctIndex: 0,
            explanation:
              "Both edges move forward only. Each item enters the window once and leaves once, which is what makes the scan O(n).",
            order: 1,
          },
          {
            question: "Why is sliding window faster than checking every possible subarray?",
            options: [
              "It uses less memory",
              "It reuses the work of the previous window instead of starting over",
              "It sorts the array first",
              "It skips every second element",
            ],
            correctIndex: 1,
            explanation:
              "The window's sum or set is updated as the edges move, so each step costs O(1) instead of re-scanning the whole range.",
            order: 2,
          },
          {
            question: "For the longest substring without repeats, when does the left edge move?",
            options: [
              "After every character",
              "Only when the string ends",
              "When the window contains a repeated character",
              "Never — the window only grows",
            ],
            correctIndex: 2,
            explanation:
              "The left edge advances until the repeat is out of the window, then the right edge can grow again.",
            order: 3,
          },
          {
            question: "What is the time complexity of a well-written sliding window scan?",
            options: ["O(n²)", "O(n)", "O(n log n)", "O(2^n)"],
            correctIndex: 1,
            explanation:
              "Each edge crosses the array at most once, so the total work is linear in the size of the input.",
            order: 4,
          },
          {
            question: "The largest sum of any 3 consecutive numbers in [2, 1, 5, 1, 3, 2] is:",
            options: ["7", "8", "9", "10"],
            correctIndex: 2,
            explanation:
              "The windows are 2+1+5=8, 1+5+1=7, 5+1+3=9, 1+3+2=6. The largest is 9.",
            order: 5,
          },
        ],
      },
    ],
  },
  {
    slug: "linked-lists",
    title: "Linked Lists",
    description:
      "Nodes chained by pointers: cheap inserts, no random access, and the foundation of many other structures.",
    order: 2,
    lessons: [
      {
        slug: "singly-linked-lists",
        title: "Singly Linked Lists",
        description:
          "Nodes with a value and a next pointer. Walk the chain, insert by rewiring two pointers, and see why there is no indexing.",
        order: 1,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "A node holds a value and a next pointer",
              paragraphs: [
                "A linked list is a chain of nodes. Each node stores one value and a pointer to the next node in the chain. The last node points to nothing (null), which marks the end.",
                "Unlike an array, the nodes do not have to sit next to each other in memory. Each node can live anywhere; the pointers are what hold the order together.",
              ],
            },
            {
              title: "You can only walk, never jump",
              paragraphs: [
                "To reach the 5th node, you start at the head and follow next pointers four times. There is no formula for the address of node number 5, so access is O(n).",
                "This is the core trade-off of the structure. Arrays give you instant access by index; linked lists give you cheap inserts and deletes. Pick the one whose strength matches your problem.",
              ],
            },
            {
              title: "Inserting means rewiring two pointers",
              paragraphs: [
                "To insert a new node between A and B, set the new node's next pointer to B, then set A's next pointer to the new node. No other node moves.",
                "The order matters: point the new node at B first. If you overwrite A's pointer first, you lose the only route to B and the rest of the list is stranded.",
              ],
            },
            {
              title: "Deleting means skipping one node",
              paragraphs: [
                "To delete B, find the node before it (A) and set A's next pointer to B's next node. B is no longer reachable from the head, so it is gone from the list.",
                "You need the previous node, not the node itself — which is why deleting by value costs a walk to find the node before the one you want to remove.",
              ],
            },
            {
              title: "The head pointer is special",
              paragraphs: [
                "Inserting or deleting at the very start changes the head itself, so the caller must get the new head back. A common bug is updating a local head variable and forgetting to return it.",
                "A dummy node (also called a sentinel) placed before the real head removes this special case: every insert and delete then has a previous node, including the first one.",
              ],
            },
          ],
          visualization: {
            kind: "linked-list",
            mode: "traverse",
            initialValues: [10, 20, 30, 40],
          },
        },
        problem: {
          slug: "count-linked-list-nodes",
          title: "Count the Nodes",
          description:
            "Given the head of a singly linked list, return how many nodes it contains. The input is given as an array of values; it is turned into a linked list before your function runs. Your function receives the head node (a ListNode with .val and .next), and an empty list is passed as null.",
          difficulty: "easy",
          starterCode:
            "function countNodes(head) {\n  // Write your solution here.\n  // head is a ListNode (.val, .next) or null.\n  // Return the number of nodes in the list.\n}\n\nmodule.exports = countNodes;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[1, 2, 3]", expectedOutput: "3", isHidden: false, order: 1 },
            { input: "[]", expectedOutput: "0", isHidden: false, order: 2 },
            { input: "[7]", expectedOutput: "1", isHidden: false, order: 3 },
            { input: "[5, 5, 5, 5, 5]", expectedOutput: "5", isHidden: true, order: 4 },
            { input: "[10, 20, 30, 40, 50, 60]", expectedOutput: "6", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What does each node in a singly linked list store?",
            options: [
              "A value and an index",
              "A value and a pointer to the next node",
              "A value and a pointer to the previous node",
              "Only a value",
            ],
            correctIndex: 1,
            explanation:
              "Each node holds its value and a next pointer. There is no index and no backward pointer.",
            order: 1,
          },
          {
            question: "What is the time complexity of reaching the 10th node of a linked list?",
            options: ["O(1)", "O(log n)", "O(n)", "O(n²)"],
            correctIndex: 2,
            explanation:
              "You must walk from the head, following next pointers, so reaching a node takes time proportional to its position.",
            order: 2,
          },
          {
            question: "To insert a new node between A and B, what is the correct first step?",
            options: [
              "Set A's next pointer to the new node",
              "Set the new node's next pointer to B",
              "Set B's next pointer to the new node",
              "Set the new node's next pointer to A",
            ],
            correctIndex: 1,
            explanation:
              "Point the new node at B first. If you overwrite A's pointer first, the route to B is lost.",
            order: 3,
          },
          {
            question: "Why is deleting the first node a special case?",
            options: [
              "The first node has no value",
              "There is no previous node, so the head itself must change",
              "The first node cannot be reached",
              "The list must be rebuilt from scratch",
            ],
            correctIndex: 1,
            explanation:
              "Deleting any other node rewires its predecessor. The head has no predecessor, so the head pointer itself is what changes.",
            order: 4,
          },
          {
            question: "What problem does a dummy (sentinel) node solve?",
            options: [
              "It makes the list faster to traverse",
              "It removes the special case for operations at the head",
              "It stores the length of the list",
              "It prevents cycles",
            ],
            correctIndex: 1,
            explanation:
              "With a dummy node before the real head, every insert and delete has a previous node, so head operations use the same code as the rest.",
            order: 5,
          },
        ],
      },
      {
        slug: "doubly-linked-lists-and-cycles",
        title: "Doubly Linked Lists & Cycles",
        description:
          "A prev pointer makes walking both ways possible, and Floyd's cycle detection finds loops without extra memory.",
        order: 2,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "Two pointers per node",
              paragraphs: [
                "A doubly linked list node has a next pointer and a prev pointer. You can walk forward from the head or backward from the tail, and you can delete a node as soon as you find it — no need to hunt for its predecessor first.",
                "The price is one extra pointer per node and twice the rewiring on every insert and delete: four pointer updates instead of two. That is a fair trade when backward walks or deletions by node are common.",
              ],
            },
            {
              title: "Deleting with a prev pointer",
              paragraphs: [
                "To delete node B, link its neighbours directly: set B.prev.next to B.next, and set B.next.prev to B.prev. Both neighbours are reachable from B itself.",
                "That is the main practical win of the doubly linked list. In a singly linked list, deleting a node you already hold still costs a walk from the head to find the node before it.",
              ],
            },
            {
              title: "A cycle is a list that never ends",
              paragraphs: [
                "If some node's next pointer points back to an earlier node, the list loops forever. A plain traversal would never finish, so you need a way to detect the loop without walking forever.",
                "Cycles usually come from a bug — a wrong pointer assignment — but some structures use them on purpose, such as a circular list where the tail points back to the head.",
              ],
            },
            {
              title: "Floyd's tortoise and hare",
              paragraphs: [
                "Send two pointers down the list: the tortoise moves one step at a time, the hare moves two. If there is a cycle, the hare laps the tortoise and they meet. If there is no cycle, the hare reaches the end (null).",
                "This uses O(1) extra memory — no set of visited nodes, no marking. It runs in O(n) time, and it works because the hare gains exactly one step on the tortoise per round once both are inside the loop.",
              ],
            },
            {
              title: "Finding where the cycle starts",
              paragraphs: [
                "Once the two pointers meet, keep one where it is and move the other back to the head. Then advance both one step at a time. The node where they meet again is the start of the cycle.",
                "This works because of the distances involved: the meeting point inside the loop is exactly as far from the loop's start as the head is. It is a neat piece of maths, and worth tracing once on paper with a small example.",
              ],
            },
          ],
          visualization: {
            kind: "linked-list",
            mode: "cycle",
            initialValues: [1, 2, 3, 4],
            loopBackIndex: 1,
          },
        },
        problem: {
          slug: "detect-cycle-in-linked-list",
          title: "Detect a Cycle",
          description:
            "Given the head of a linked list, return true if the list contains a cycle and false otherwise. The input is given as [values, pos], where values is the list as an array and pos is the index of the node the tail links back to (-1 means no cycle). Your function receives the head node. Use Floyd's tortoise-and-hare technique: O(1) extra space.",
          difficulty: "medium",
          starterCode:
            "function hasCycle(head) {\n  // Write your solution here.\n  // Return true if the list has a cycle, false otherwise.\n}\n\nmodule.exports = hasCycle;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[3, 2, 0, -4], 1]", expectedOutput: "true", isHidden: false, order: 1 },
            { input: "[[1, 2], 0]", expectedOutput: "true", isHidden: false, order: 2 },
            { input: "[[1], -1]", expectedOutput: "false", isHidden: false, order: 3 },
            { input: "[[1, 2, 3, 4, 5], 4]", expectedOutput: "true", isHidden: true, order: 4 },
            { input: "[[1, 2, 3], -1]", expectedOutput: "false", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What extra pointer does a doubly linked list node have?",
            options: [
              "A pointer to the head",
              "A pointer to the previous node",
              "A pointer to the middle node",
              "A pointer to the tail",
            ],
            correctIndex: 1,
            explanation:
              "Each node stores both next and prev, so the list can be walked in either direction.",
            order: 1,
          },
          {
            question: "What is the main advantage of the prev pointer when deleting a node?",
            options: [
              "Deletion becomes O(1) once you hold the node",
              "The list uses less memory",
              "Traversal becomes O(log n)",
              "Cycles become impossible",
            ],
            correctIndex: 0,
            explanation:
              "With prev available, the node's neighbours can be linked directly without a walk to find the predecessor.",
            order: 2,
          },
          {
            question: "In Floyd's cycle detection, how fast does the hare move?",
            options: [
              "One step at a time",
              "Two steps at a time",
              "Three steps at a time",
              "It moves backwards",
            ],
            correctIndex: 1,
            explanation:
              "The tortoise moves one step and the hare moves two. Inside a cycle the hare gains a step per round and must eventually meet the tortoise.",
            order: 3,
          },
          {
            question: "If the hare reaches null, what does that mean?",
            options: [
              "There is a cycle",
              "There is no cycle",
              "The list is empty",
              "The tortoise is lost",
            ],
            correctIndex: 1,
            explanation:
              "Reaching the end proves the list terminates, so no cycle exists.",
            order: 4,
          },
          {
            question: "How much extra memory does Floyd's algorithm use?",
            options: ["O(n)", "O(log n)", "O(1)", "O(n²)"],
            correctIndex: 2,
            explanation:
              "It keeps only two pointers, so the extra space is constant regardless of list size.",
            order: 5,
          },
        ],
      },
      {
        slug: "reversing-a-linked-list",
        title: "Reversing a Linked List",
        description:
          "The classic pointer-rewiring exercise: flip every next pointer in one pass, in place.",
        order: 3,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "Reversing means flipping every arrow",
              paragraphs: [
                "A reversed list has the same nodes in the opposite order. The tail becomes the head, and every next pointer points at the node that used to be before it.",
                "You cannot just read the values backwards — the structure itself has to change. Each node's next pointer must be rewired, one node at a time.",
              ],
            },
            {
              title: "Three pointers: prev, current, next",
              paragraphs: [
                "Walk the list with three pointers. prev starts at null, current starts at the head. Before you overwrite current.next, save it in next — otherwise the rest of the list is lost.",
                "Then point current.next at prev, move prev forward to current, and move current forward to next. Repeat until current is null. prev is then the new head.",
              ],
            },
            {
              title: "Why the order of the three steps matters",
              paragraphs: [
                "The single most common bug is overwriting current.next before saving it. The moment you do, the only pointer to the rest of the list is gone, and the list is cut in half.",
                "The safe order is always: save next, flip the pointer, advance both pointers. If you write those three lines in that order, the algorithm cannot lose nodes.",
              ],
            },
            {
              title: "In place, in one pass",
              paragraphs: [
                "The iterative reversal touches each node once and uses only three extra pointers, so it runs in O(n) time and O(1) extra space. Nothing is copied and no new nodes are created.",
                "A recursive version exists too: reverse the rest of the list, then fix the last link. It is shorter to write, but it uses O(n) stack space, so the iterative version is the safer default.",
              ],
            },
            {
              title: "Check the edges",
              paragraphs: [
                "An empty list (head is null) reverses to null, and a one-node list reverses to itself. Both fall out of the same loop without any special case, which is a good sign the loop is written correctly.",
                "When testing, always check those two cases plus a two-node list. Two nodes are enough to expose a lost-pointer bug that a longer list might hide.",
              ],
            },
          ],
          visualization: {
            kind: "linked-list",
            mode: "reverse",
            initialValues: [1, 2, 3, 4, 5],
          },
        },
        problem: {
          slug: "reverse-a-linked-list",
          title: "Reverse a Linked List",
          description:
            "Given the head of a singly linked list, reverse the list and return the new head. The input is given as an array of values; it is turned into a linked list before your function runs, and your answer is read back as an array. Reverse it in place with O(1) extra space.",
          difficulty: "easy",
          starterCode:
            "function reverseList(head) {\n  // Write your solution here.\n  // Return the head of the reversed list.\n}\n\nmodule.exports = reverseList;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[1, 2, 3, 4, 5]", expectedOutput: "[5, 4, 3, 2, 1]", isHidden: false, order: 1 },
            { input: "[1, 2]", expectedOutput: "[2, 1]", isHidden: false, order: 2 },
            { input: "[]", expectedOutput: "[]", isHidden: false, order: 3 },
            { input: "[1]", expectedOutput: "[1]", isHidden: true, order: 4 },
            { input: "[9, 8, 7, 6]", expectedOutput: "[6, 7, 8, 9]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In the iterative reversal, what three pointers do you keep?",
            options: [
              "head, tail, and middle",
              "prev, current, and next",
              "left, right, and mid",
              "first, second, and third",
            ],
            correctIndex: 1,
            explanation:
              "prev is the reversed part so far, current is the node being flipped, and next saves the rest of the list before the flip.",
            order: 1,
          },
          {
            question: "Why must you save current.next before overwriting it?",
            options: [
              "To keep the list sorted",
              "To avoid losing the rest of the list",
              "To count the nodes",
              "To free memory",
            ],
            correctIndex: 1,
            explanation:
              "current.next is the only route to the nodes after current. Overwriting it first cuts the list in half.",
            order: 2,
          },
          {
            question: "What is the new head when the loop finishes?",
            options: [
              "current",
              "next",
              "prev",
              "The original head",
            ],
            correctIndex: 2,
            explanation:
              "The loop ends when current is null, and prev then points at the last node processed — the new head.",
            order: 3,
          },
          {
            question: "What are the time and space costs of iterative reversal?",
            options: [
              "O(n) time, O(n) space",
              "O(n²) time, O(1) space",
              "O(n) time, O(1) space",
              "O(log n) time, O(1) space",
            ],
            correctIndex: 2,
            explanation:
              "Each node is visited once and only three pointers are kept, so it is linear time and constant extra space.",
            order: 4,
          },
          {
            question: "Reversing an empty list (head is null) should return:",
            options: [
              "An error",
              "A new empty node",
              "null",
              "The number 0",
            ],
            correctIndex: 2,
            explanation:
              "There is nothing to reverse, so the reversed list is also empty: null.",
            order: 5,
          },
        ],
      },
    ],
  },
  {
    slug: "stacks-and-queues",
    title: "Stacks & Queues",
    description:
      "LIFO and FIFO: the two orderings that power undo, backtracking, breadth-first search, and scheduling.",
    order: 3,
    lessons: [
      {
        slug: "stacks-lifo-in-action",
        title: "Stacks: LIFO in Action",
        description:
          "Push and pop from one end only. Balanced brackets, undo history, and the call stack all run on this rule.",
        order: 1,
        durationMinutes: 20,
        content: {
          steps: [
            {
              title: "Last in, first out",
              paragraphs: [
                "A stack is a pile: you add items to the top and take them from the top. The last item pushed is the first item popped — LIFO, last in, first out.",
                "You never reach into the middle. Push adds to the top, pop removes from the top, and peek looks at the top without removing it. That restriction is the whole point: it makes the behaviour predictable.",
              ],
            },
            {
              title: "An array is all you need",
              paragraphs: [
                "A stack is usually just an array with discipline: push is append, pop is remove-from-the-end. Every operation is O(1), because it only ever touches the end of the array.",
                "A stack is an idea about access order, not a special piece of memory. Any language's array or list can be a stack if you only ever use one end.",
              ],
            },
            {
              title: "Balanced brackets",
              paragraphs: [
                "The classic stack problem is checking brackets. Scan the string: push every opening bracket, and when a closing bracket appears, pop and check it matches.",
                "If the popped bracket is the wrong kind, or the stack is empty when a closer appears, the string is unbalanced. If the stack is empty at the end, every bracket found its match.",
              ],
            },
            {
              title: "Undo and the call stack",
              paragraphs: [
                "Undo history is a stack: each action is pushed, and undo pops the most recent one. Redo is a second stack, filled by undo and emptied by new actions.",
                "Your program itself runs on a stack. Every function call pushes a frame, and every return pops one. That is why infinite recursion ends in a stack overflow: the pile grows until the memory runs out.",
              ],
            },
            {
              title: "When a stack is the wrong tool",
              paragraphs: [
                "A stack only gives you the most recent item. If you need the oldest item, or an item in the middle, you would have to pop everything above it — and then push it all back.",
                "That is the signal to use a queue, a list, or a hash map instead. The stack's strength is exactly its restriction, so use it where most-recent-first is what the problem wants.",
              ],
            },
          ],
          visualization: {
            kind: "stack",
            mode: "basic",
            initialValues: [5, 10, 15],
          },
        },
        problem: {
          slug: "valid-parentheses",
          title: "Valid Parentheses",
          description:
            "Given a string containing only the characters '(', ')', '{', '}', '[' and ']', determine whether the brackets are balanced. Every opening bracket must be closed by the same kind of bracket, in the correct order. Use a stack.",
          difficulty: "easy",
          starterCode:
            "function isValid(s) {\n  // Write your solution here.\n  // Return true if the brackets are balanced, false otherwise.\n}\n\nmodule.exports = isValid;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "\"()\"", expectedOutput: "true", isHidden: false, order: 1 },
            { input: "\"()[]{}\"", expectedOutput: "true", isHidden: false, order: 2 },
            { input: "\"(]\"", expectedOutput: "false", isHidden: false, order: 3 },
            { input: "\"([)]\"", expectedOutput: "false", isHidden: true, order: 4 },
            { input: "\"{[]}\"", expectedOutput: "true", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What does LIFO mean?",
            options: [
              "Last in, first out",
              "Last in, first in",
              "Least in, fastest out",
              "Longest in, first out",
            ],
            correctIndex: 0,
            explanation:
              "LIFO means the most recently added item is the first one removed.",
            order: 1,
          },
          {
            question: "Which operation removes the top item of a stack?",
            options: ["peek", "push", "pop", "enqueue"],
            correctIndex: 2,
            explanation:
              "Pop removes and returns the top item. Push adds, peek only looks.",
            order: 2,
          },
          {
            question: "What is the time complexity of push and pop on an array-backed stack?",
            options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
            correctIndex: 2,
            explanation:
              "Both operations touch only the end of the array, so they are constant time.",
            order: 3,
          },
          {
            question: "In the bracket-checking algorithm, what happens when a closing bracket appears?",
            options: [
              "It is pushed onto the stack",
              "The top of the stack is popped and checked against it",
              "The stack is cleared",
              "The scan restarts from the beginning",
            ],
            correctIndex: 1,
            explanation:
              "A closer must match the most recent unmatched opener, which is exactly the top of the stack.",
            order: 4,
          },
          {
            question: "What causes a stack overflow in a program?",
            options: [
              "Pushing too many items onto a data stack",
              "Function calls nesting so deep the call stack runs out of memory",
              "Popping from an empty stack",
              "Using a stack instead of a queue",
            ],
            correctIndex: 1,
            explanation:
              "Each call pushes a frame onto the call stack. Endless recursion grows it until memory runs out.",
            order: 5,
          },
        ],
      },
      {
        slug: "queues-and-deques",
        title: "Queues & Deques",
        description:
          "First in, first out. Queues schedule work fairly; deques add fast access at both ends.",
        order: 2,
        durationMinutes: 20,
        content: {
          steps: [
            {
              title: "First in, first out",
              paragraphs: [
                "A queue is a line: items join at the back and leave from the front. The first item enqueued is the first item dequeued — FIFO, first in, first out.",
                "Enqueue adds to the rear, dequeue removes from the front, and peek looks at the front. Like a stack, a queue restricts where you can touch it — but at the opposite end from where you add.",
              ],
            },
            {
              title: "Why a plain array is a bad queue",
              paragraphs: [
                "If a queue is an array and the front is index 0, every dequeue shifts all remaining items one place left. That makes dequeue O(n), which defeats the purpose.",
                "The fix is a circular array: keep a front index and a rear index that wrap around to the start when they reach the end. Both operations then stay O(1), at the cost of a fixed capacity.",
              ],
            },
            {
              title: "Where queues show up",
              paragraphs: [
                "Queues schedule work fairly: print jobs, web requests, and tasks waiting for a worker all take their turn in arrival order. Nobody jumps the line.",
                "Breadth-first search is built on a queue: it explores nodes level by level because the queue always hands back the node that has waited longest.",
              ],
            },
            {
              title: "A deque opens both ends",
              paragraphs: [
                "A deque (double-ended queue) allows adding and removing at both ends: push and pop at the front, push and pop at the back. It can act as a stack (use one end) or a queue (add at one end, remove at the other).",
                "Deques are the tool for sliding-window maximum problems, where items enter at the back and leave from either end depending on their value and age.",
              ],
            },
            {
              title: "Stack or queue? Ask who should go first",
              paragraphs: [
                "The choice between a stack and a queue is a choice about order: most recent first (stack) or oldest first (queue). Undo wants the most recent action; a printer wants the oldest waiting job.",
                "When you are unsure, describe the order the items must come out in. That sentence tells you which structure to reach for.",
              ],
            },
          ],
          visualization: {
            kind: "queue",
            initialValues: [1, 2, 3],
          },
        },
        problem: {
          slug: "time-needed-to-buy-tickets",
          title: "Time Needed to Buy Tickets",
          description:
            "There are n people in a queue. Person i wants to buy tickets[i] tickets. Each second, the person at the front buys one ticket and, if they still want more, goes to the back of the queue. Given the array tickets and an index k, return how many seconds it takes until the person at position k finishes buying all their tickets.",
          difficulty: "easy",
          starterCode:
            "function timeRequiredToBuy(tickets, k) {\n  // Write your solution here.\n  // Return the number of seconds until person k is done.\n}\n\nmodule.exports = timeRequiredToBuy;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[2, 3, 2], 0]", expectedOutput: "4", isHidden: false, order: 1 },
            { input: "[[5, 1, 1, 1], 0]", expectedOutput: "8", isHidden: false, order: 2 },
            { input: "[[1, 1, 1], 2]", expectedOutput: "3", isHidden: false, order: 3 },
            { input: "[[3, 2, 1], 2]", expectedOutput: "6", isHidden: true, order: 4 },
            { input: "[[1], 0]", expectedOutput: "1", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What does FIFO mean?",
            options: [
              "First in, first out",
              "First in, fastest out",
              "Fast in, first out",
              "First in, first in",
            ],
            correctIndex: 0,
            explanation:
              "FIFO means the item that waited longest leaves first — the order of a queue.",
            order: 1,
          },
          {
            question: "Why is dequeue O(n) on a plain array used as a queue?",
            options: [
              "The array must be sorted first",
              "Removing from the front shifts every remaining item left",
              "Arrays cannot remove items",
              "The rear index must be recalculated",
            ],
            correctIndex: 1,
            explanation:
              "With the front at index 0, every dequeue moves all remaining elements, which is linear work.",
            order: 2,
          },
          {
            question: "What does a circular array fix for queues?",
            options: [
              "It makes the queue hold unlimited items",
              "It lets the front and rear wrap around, keeping both operations O(1)",
              "It removes the need for a rear pointer",
              "It sorts the queue automatically",
            ],
            correctIndex: 1,
            explanation:
              "Front and rear indexes wrap to the start when they reach the end, so no shifting is ever needed.",
            order: 3,
          },
          {
            question: "Which search algorithm is built on a queue?",
            options: [
              "Depth-first search",
              "Binary search",
              "Breadth-first search",
              "Linear search",
            ],
            correctIndex: 2,
            explanation:
              "BFS explores level by level because the queue always returns the node that has waited longest.",
            order: 4,
          },
          {
            question: "A deque allows operations at:",
            options: [
              "Only the front",
              "Only the back",
              "Both ends",
              "The middle only",
            ],
            correctIndex: 2,
            explanation:
              "A double-ended queue supports adding and removing at the front and at the back.",
            order: 5,
          },
        ],
      },
      {
        slug: "monotonic-stacks",
        title: "Monotonic Stacks",
        description:
          "A stack that keeps its elements in order, used to find the next greater or smaller element in one pass.",
        order: 3,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "A stack that stays in order",
              paragraphs: [
                "A monotonic stack is an ordinary stack with one extra rule: its elements always stay in increasing (or decreasing) order from bottom to top. Every push first pops whatever would break that order.",
                "The stack is usually filled with indexes rather than values, so you can look up the value when you need it and still know where each item sits in the array.",
              ],
            },
            {
              title: "Next greater element, in one pass",
              paragraphs: [
                "Walk the array left to right. For each new value, pop from the stack while the top is smaller than the new value — those popped items have just found their next greater element: the new value.",
                "Then push the current index. When the walk ends, whatever is left in the stack has no greater element to its right, so its answer is -1.",
              ],
            },
            {
              title: "Why each item is pushed and popped once",
              paragraphs: [
                "Every index enters the stack exactly once and leaves exactly once. Even though the inner while loop looks nested, the total number of pops across the whole run cannot exceed n.",
                "That is why the algorithm is O(n) overall, not O(n²). The nested loop is a red herring: amortized over the whole scan, each step does constant work.",
              ],
            },
            {
              title: "Flip the comparison, flip the problem",
              paragraphs: [
                "Popping while the top is greater instead of smaller gives the next smaller element. Walking right to left instead of left to right gives the previous greater or smaller element.",
                "Four small changes, four different answers. Recognising which one a problem wants is most of the skill — the code itself barely changes.",
              ],
            },
            {
              title: "Where monotonic stacks show up",
              paragraphs: [
                "Daily temperatures asks how many days until a warmer day — that is next greater element with distances. The largest rectangle in a histogram uses a monotonic stack to find how far each bar can extend.",
                "Whenever a problem asks about the nearest bigger or smaller neighbour, reach for a monotonic stack before anything else. It is the one-pass answer to that whole family.",
              ],
            },
          ],
          visualization: {
            kind: "stack",
            mode: "monotonic",
            initialValues: [2, 1, 2, 4, 3],
          },
        },
        problem: {
          slug: "next-greater-element",
          title: "Next Greater Element",
          description:
            "Given an array of integers, return a new array where each position holds the first value to the right that is greater than the value at that position, or -1 if there is no greater value to the right. Use a monotonic stack to do it in one pass.",
          difficulty: "medium",
          starterCode:
            "function nextGreaterElement(nums) {\n  // Write your solution here.\n  // Return an array of the next greater value for each position, or -1.\n}\n\nmodule.exports = nextGreaterElement;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[2, 1, 2, 4, 3]", expectedOutput: "[4, 2, 4, -1, -1]", isHidden: false, order: 1 },
            { input: "[4, 3, 2, 1]", expectedOutput: "[-1, -1, -1, -1]", isHidden: false, order: 2 },
            { input: "[1]", expectedOutput: "[-1]", isHidden: false, order: 3 },
            { input: "[1, 3, 2, 4]", expectedOutput: "[3, 4, 4, -1]", isHidden: true, order: 4 },
            { input: "[5, 4, 3, 2, 6]", expectedOutput: "[6, 6, 6, 6, -1]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What rule defines a monotonic stack?",
            options: [
              "It never holds more than 3 items",
              "Its elements always stay in order from bottom to top",
              "It only holds even numbers",
              "It pops on every push",
            ],
            correctIndex: 1,
            explanation:
              "A monotonic stack keeps its elements increasing (or decreasing). Each push first pops whatever would break the order.",
            order: 1,
          },
          {
            question: "In the next-greater-element scan, when do you pop from the stack?",
            options: [
              "When the stack is full",
              "While the top is smaller than the current value",
              "After every push",
              "Only at the end",
            ],
            correctIndex: 1,
            explanation:
              "A smaller top has just found its next greater element — the current value — so it is popped and answered.",
            order: 2,
          },
          {
            question: "What is left in the stack when the scan finishes?",
            options: [
              "Nothing",
              "The indexes with no greater element to their right",
              "The largest value only",
              "The first element",
            ],
            correctIndex: 1,
            explanation:
              "Anything never popped was never beaten by a later value, so its answer is -1.",
            order: 3,
          },
          {
            question: "What is the time complexity of the next-greater-element algorithm?",
            options: ["O(n²)", "O(n log n)", "O(n)", "O(1)"],
            correctIndex: 2,
            explanation:
              "Each index is pushed once and popped once, so the total work is linear even though a loop sits inside a loop.",
            order: 4,
          },
          {
            question: "To find the next smaller element instead, you would:",
            options: [
              "Walk the array twice",
              "Pop while the top is greater than the current value",
              "Use a queue instead",
              "Sort the array first",
            ],
            correctIndex: 1,
            explanation:
              "Flipping the comparison flips the problem: popping greater tops answers them with the current (smaller) value.",
            order: 5,
          },
        ],
      },
    ],
  },
  {
    slug: "trees",
    title: "Trees",
    description:
      "Hierarchies made of nodes: traversals, search trees, and heaps that always hand you the smallest or largest item.",
    order: 4,
    lessons: [
      {
        slug: "binary-trees-and-traversals",
        title: "Binary Trees & Traversals",
        description:
          "In-order, pre-order, post-order, and level-order walks, and what each one is actually for.",
        order: 1,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "A tree is nodes with children",
              paragraphs: [
                "A tree is a hierarchy: one root node at the top, each node having up to two children in a binary tree — a left child and a right child. A node with no children is a leaf.",
                "Trees show up everywhere: file systems, organisation charts, HTML documents, and expression trees. The shape is the same in all of them — a root, branches, and leaves.",
              ],
            },
            {
              title: "Depth, height, and size",
              paragraphs: [
                "The depth of a node is how many edges lie between it and the root. The height of a tree is the depth of its deepest leaf — the longest root-to-leaf path.",
                "The size is the number of nodes. A full binary tree of height h holds at most 2^(h+1) − 1 nodes, which is why balanced trees can hold a lot in very few levels.",
              ],
            },
            {
              title: "Three depth-first orders",
              paragraphs: [
                "A traversal visits every node once. The three depth-first orders differ only in when the current node is visited relative to its children. In-order visits left, then the node, then right. Pre-order visits the node first, then left, then right. Post-order visits left and right first, and the node last.",
                "On a binary search tree, in-order visits the values in sorted order. Pre-order gives you a copy of the tree's shape (useful for serialising it), and post-order visits children before parents (useful for deleting a tree safely).",
              ],
            },
            {
              title: "Level order: breadth first",
              paragraphs: [
                "Level-order traversal visits the tree one level at a time, left to right, using a queue. It is the breadth-first walk, and it is the order you see in diagrams drawn row by row.",
                "Level order is the natural way to find the shortest path in a tree, to print a tree level by level, or to check whether a tree is complete.",
              ],
            },
            {
              title: "Recursion matches the shape",
              paragraphs: [
                "Tree code is usually recursive because the structure is recursive: a tree is a node plus two smaller trees. The base case is the empty tree (null), and the recursive step handles the children.",
                "Most traversal bugs come from visiting in the wrong order or forgetting the null check. If you can say the order in words — left, node, right — the code writes itself.",
              ],
            },
          ],
          visualization: {
            kind: "tree",
            initialValues: [4, 2, 6, 1, 3, 5, 7],
          },
        },
        problem: {
          slug: "maximum-depth-of-binary-tree",
          title: "Maximum Depth of a Binary Tree",
          description:
            "Given the root of a binary tree, return its maximum depth: the number of nodes on the longest path from the root down to the farthest leaf. The input is given as a level-order array where null means a missing child, for example [3, 9, 20, null, null, 15, 7]. A helper builds the tree before your function runs; your function receives the root node. An empty tree is passed as [].",
          difficulty: "easy",
          starterCode:
            "function maxDepth(root) {\n  // Write your solution here.\n  // root is a tree node (.val, .left, .right) or null.\n  // Return the maximum depth of the tree.\n}\n\nmodule.exports = maxDepth;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[3, 9, 20, null, null, 15, 7]", expectedOutput: "3", isHidden: false, order: 1 },
            { input: "[1, null, 2]", expectedOutput: "2", isHidden: false, order: 2 },
            { input: "[]", expectedOutput: "0", isHidden: false, order: 3 },
            { input: "[1, 2, 3, 4, 5]", expectedOutput: "3", isHidden: true, order: 4 },
            { input: "[1]", expectedOutput: "1", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In a binary tree, how many children can a node have at most?",
            options: ["1", "2", "3", "As many as it wants"],
            correctIndex: 1,
            explanation:
              "Binary means at most two children: a left child and a right child.",
            order: 1,
          },
          {
            question: "What is the height of a tree with only a root node?",
            options: ["0", "1", "2", "It has no height"],
            correctIndex: 0,
            explanation:
              "Height is counted in edges: the root alone has depth 0, so the tree's height is 0. (Counting nodes instead gives 1 — both conventions exist, but edges is the standard here.)",
            order: 2,
          },
          {
            question: "In-order traversal of a binary search tree visits the values in what order?",
            options: [
              "Random order",
              "Sorted order",
              "Reverse sorted order",
              "Level by level",
            ],
            correctIndex: 1,
            explanation:
              "In-order is left, node, right — and in a BST everything left of a node is smaller, so the visit order is sorted.",
            order: 3,
          },
          {
            question: "Which traversal visits a node before its children?",
            options: ["In-order", "Post-order", "Pre-order", "Level-order"],
            correctIndex: 2,
            explanation:
              "Pre-order visits the node first, then the left subtree, then the right subtree.",
            order: 4,
          },
          {
            question: "Why is post-order the right choice for deleting a tree?",
            options: [
              "It is the fastest traversal",
              "It visits children before their parent, so no node is freed while still needed",
              "It uses no stack",
              "It visits the root first",
            ],
            correctIndex: 1,
            explanation:
              "Post-order processes both subtrees before the node itself, so a parent is only removed after its children are gone.",
            order: 5,
          },
        ],
      },
      {
        slug: "binary-search-trees",
        title: "Binary Search Trees",
        description:
          "Left means smaller, right means larger. Search, insert, and delete in logarithmic time when the tree stays balanced.",
        order: 2,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "One rule: left is smaller, right is larger",
              paragraphs: [
                "A binary search tree (BST) is a binary tree with one ordering rule: every value in the left subtree is smaller than the node's value, and every value in the right subtree is larger.",
                "That single rule turns the tree into a searchable structure. At each node you compare and go left or right, discarding half the remaining tree — exactly like binary search on an array, but with room to grow.",
              ],
            },
            {
              title: "Searching is a walk downhill",
              paragraphs: [
                "To find a value, start at the root. If the value matches, you are done. If it is smaller, go left; if larger, go right. Repeat until you find it or reach null, which means it is not there.",
                "In a balanced tree the walk is O(log n) — each step halves the search space. In a degenerate tree (values inserted in sorted order, forming a line), it degrades to O(n). Balance is everything.",
              ],
            },
            {
              title: "Inserting keeps the rule true",
              paragraphs: [
                "Insert by searching for the value's place: walk down comparing, and when you reach null, attach the new node there as a leaf. The new node always goes at the bottom, so the ordering rule is never broken.",
                "Duplicates are a design choice, not a law: some trees reject them, some count them, some put them on the right. Pick one rule and keep it consistent.",
              ],
            },
            {
              title: "Deleting has three cases",
              paragraphs: [
                "Deleting a leaf is easy: remove it. Deleting a node with one child is easy too: link the parent straight to the child.",
                "Deleting a node with two children is the hard case. Replace the node's value with its successor — the smallest value in its right subtree — then delete that successor (which has at most one child). The ordering rule survives.",
              ],
            },
            {
              title: "Balance is a separate job",
              paragraphs: [
                "A plain BST makes no promise about balance. Insert sorted values and you get a linked list with extra steps.",
                "Self-balancing trees (AVL, red-black) fix this by rebalancing after every insert and delete, keeping the height O(log n). That machinery is a later topic — what matters now is recognising when a BST's shape has gone wrong.",
              ],
            },
          ],
          visualization: {
            kind: "tree",
            initialValues: [8, 3, 10, 1, 6, 14],
          },
        },
        problem: {
          slug: "search-in-a-binary-search-tree",
          title: "Search in a Binary Search Tree",
          description:
            "Given the root of a binary search tree and an integer value, return the subtree rooted at the node with that value, or null if the value is not in the tree. The input is given as [tree, val], where tree is a level-order array (null means a missing child) and val is the value to find. Your answer is read back as a level-order array, or null.",
          difficulty: "easy",
          starterCode:
            "function searchBST(root, val) {\n  // Write your solution here.\n  // Return the node with value val, or null.\n}\n\nmodule.exports = searchBST;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[4, 2, 7, 1, 3], 2]", expectedOutput: "[2, 1, 3]", isHidden: false, order: 1 },
            { input: "[[4, 2, 7, 1, 3], 5]", expectedOutput: "null", isHidden: false, order: 2 },
            { input: "[[1], 1]", expectedOutput: "[1]", isHidden: false, order: 3 },
            { input: "[[8, 3, 10, 1, 6, 14], 6]", expectedOutput: "[6]", isHidden: true, order: 4 },
            { input: "[[8, 3, 10, 1, 6, 14], 14]", expectedOutput: "[14]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In a BST, where do values smaller than a node live?",
            options: [
              "In its right subtree",
              "In its left subtree",
              "At the root",
              "Only in the leaves",
            ],
            correctIndex: 1,
            explanation:
              "The BST rule: everything in the left subtree is smaller than the node, everything in the right subtree is larger.",
            order: 1,
          },
          {
            question: "What is the search time in a balanced BST with n nodes?",
            options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
            correctIndex: 1,
            explanation:
              "Each comparison discards half the remaining tree, so the walk takes logarithmic time.",
            order: 2,
          },
          {
            question: "Inserting the values 1, 2, 3, 4, 5 in order into a plain BST produces:",
            options: [
              "A balanced tree",
              "A tree shaped like a line, with O(n) search",
              "An error",
              "A complete tree",
            ],
            correctIndex: 1,
            explanation:
              "Each new value is larger than all before it, so each goes to the right — the tree degenerates into a chain.",
            order: 3,
          },
          {
            question: "To delete a BST node with two children, you replace it with:",
            options: [
              "Its left child",
              "Its right child",
              "Its successor (smallest value in its right subtree)",
              "The root",
            ],
            correctIndex: 2,
            explanation:
              "The successor is the smallest value larger than the node, so swapping it in keeps the ordering rule true.",
            order: 4,
          },
          {
            question: "Which traversal of a BST prints the values in sorted order?",
            options: ["Pre-order", "Post-order", "Level-order", "In-order"],
            correctIndex: 3,
            explanation:
              "In-order visits left, node, right — sorted order on a BST.",
            order: 5,
          },
        ],
      },
      {
        slug: "heaps-and-priority-queues",
        title: "Heaps & Priority Queues",
        description:
          "A tree stored in an array that always keeps the minimum (or maximum) at the top. The engine behind scheduling and top-k problems.",
        order: 3,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "A heap is a complete tree in an array",
              paragraphs: [
                "A heap is a binary tree with two rules: it is complete (every level is full except possibly the last, which fills left to right), and it satisfies the heap property (a parent is smaller than its children in a min-heap, larger in a max-heap).",
                "Because the tree is complete, it can be stored in a plain array with no pointers: the children of index i live at 2i+1 and 2i+2, and the parent of index i lives at (i−1)/2 rounded down.",
              ],
            },
            {
              title: "The smallest (or largest) is always on top",
              paragraphs: [
                "The heap property guarantees the root is the minimum in a min-heap or the maximum in a max-heap. Reading the top item is O(1) — it is just the first element of the array.",
                "A heap does not keep the whole array sorted. Only the root is guaranteed; the rest is only partially ordered. That is the trade-off that buys the speed of the operations below.",
              ],
            },
            {
              title: "Push: add at the end, bubble up",
              paragraphs: [
                "To insert, append the new value at the end of the array (the next free spot in the complete tree), then bubble it up: while it is smaller than its parent, swap them.",
                "Each swap moves the value one level closer to the root, and the tree has O(log n) levels, so insertion is O(log n).",
              ],
            },
            {
              title: "Pop: move the last item to the top, bubble down",
              paragraphs: [
                "To remove the top, take it out, move the last item in the array into the root's place, then bubble it down: while it is larger than its smallest child, swap them.",
                "This also costs O(log n). Building a heap from an unsorted array by repeated insertion would be O(n log n), but the bottom-up heapify trick does it in O(n).",
              ],
            },
            {
              title: "Priority queues are heaps in disguise",
              paragraphs: [
                "A priority queue is an abstract idea — a queue where items leave in priority order, not arrival order. A heap is the standard way to build one.",
                "Top-k problems are the classic use: keep a min-heap of size k while scanning, and the heap always holds the k largest values seen so far. Scheduling, Dijkstra's algorithm, and merging sorted lists all lean on the same trick.",
              ],
            },
          ],
          visualization: {
            kind: "tree",
            initialValues: [16, 14, 10, 8, 7, 9, 3],
          },
        },
        problem: {
          slug: "kth-largest-element",
          title: "Kth Largest Element",
          description:
            "Given an array of integers and an integer k, return the kth largest element in the array. Note that it is the kth largest in sorted order, not the kth distinct element. The input is given as [nums, k]. A heap of size k is the intended approach, but any correct solution passes.",
          difficulty: "medium",
          starterCode:
            "function findKthLargest(nums, k) {\n  // Write your solution here.\n  // Return the kth largest element.\n}\n\nmodule.exports = findKthLargest;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[3, 2, 1, 5, 6, 4], 2]", expectedOutput: "5", isHidden: false, order: 1 },
            { input: "[[3, 2, 3, 1, 2, 4, 5, 5, 6], 4]", expectedOutput: "4", isHidden: false, order: 2 },
            { input: "[[1], 1]", expectedOutput: "1", isHidden: false, order: 3 },
            { input: "[[7, 10, 4, 3, 20, 15], 3]", expectedOutput: "10", isHidden: true, order: 4 },
            { input: "[[2, 2, 2, 2], 2]", expectedOutput: "2", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In a min-heap, where is the smallest element?",
            options: [
              "At the last index",
              "At the root (first element of the array)",
              "In the middle",
              "It depends on the values",
            ],
            correctIndex: 1,
            explanation:
              "The heap property puts the minimum at the root, so reading it is O(1).",
            order: 1,
          },
          {
            question: "In the array form of a heap, where are the children of index i?",
            options: [
              "i+1 and i+2",
              "2i and 2i+1",
              "2i+1 and 2i+2",
              "i/2 and i/2+1",
            ],
            correctIndex: 2,
            explanation:
              "With 0-based indexing, the children of i are at 2i+1 (left) and 2i+2 (right), and the parent is at (i−1)/2 rounded down.",
            order: 2,
          },
          {
            question: "What is the cost of inserting one item into a heap of n items?",
            options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
            correctIndex: 1,
            explanation:
              "The item bubbles up at most one level per swap, and the tree has O(log n) levels.",
            order: 3,
          },
          {
            question: "Is a heap fully sorted?",
            options: [
              "Yes, always",
              "No — only the root is guaranteed to be the extreme value",
              "Yes, except the last level",
              "No — the root is the largest in a min-heap",
            ],
            correctIndex: 1,
            explanation:
              "A heap is only partially ordered: each parent beats its children, but siblings and deeper levels are not in sorted order.",
            order: 4,
          },
          {
            question: "What data structure is a priority queue usually built on?",
            options: [
              "A hash table",
              "A heap",
              "A linked list",
              "A binary search tree",
            ],
            correctIndex: 1,
            explanation:
              "A heap gives O(1) access to the highest-priority item and O(log n) insert and remove, which is exactly what a priority queue needs.",
            order: 5,
          },
        ],
      },
    ],
  },
  {
    slug: "graphs",
    title: "Graphs",
    description:
      "Nodes and edges for maps, networks, and dependencies — and the two searches that explore them.",
    order: 5,
    lessons: [
      {
        slug: "graph-representations",
        title: "Graph Representations",
        description:
          "Adjacency lists versus adjacency matrices, directed versus undirected, and when each choice pays off.",
        order: 1,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "Vertices and edges",
              paragraphs: [
                "A graph is a set of vertices (nodes) joined by edges. The vertices are the things — cities, people, web pages — and the edges are the relationships between them.",
                "Edges can be directed (one-way, like a web link or a follows relationship) or undirected (two-way, like a friendship or a road). They can also carry a weight, such as a distance or a cost.",
              ],
            },
            {
              title: "Adjacency lists: neighbours per node",
              paragraphs: [
                "An adjacency list stores, for each vertex, the list of vertices it connects to. For a graph with V vertices and E edges, that takes O(V + E) space — it only stores edges that exist.",
                "Finding all neighbours of a vertex is fast: just read its list. Checking whether one specific edge exists costs a scan of that list, which is O(degree) in the worst case.",
              ],
            },
            {
              title: "Adjacency matrices: a grid of yes and no",
              paragraphs: [
                "An adjacency matrix is a V × V grid where cell [i][j] says whether an edge runs from i to j (or holds its weight). Checking one edge is O(1) — just read the cell.",
                "The price is space: O(V²) even when the graph has almost no edges. A sparse graph with a million vertices would need a trillion cells, so matrices only make sense for dense graphs.",
              ],
            },
            {
              title: "Sparse or dense decides the choice",
              paragraphs: [
                "Most real graphs are sparse — social networks, road maps, dependency graphs — so the adjacency list is the default choice in practice and in interviews.",
                "Reach for a matrix when the graph is dense, when you need O(1) edge lookups constantly, or when the problem is naturally a grid (in which case the grid itself is the representation).",
              ],
            },
            {
              title: "Weights and direction change the algorithms",
              paragraphs: [
                "A weighted graph needs weights stored alongside the edges: in a list, each entry becomes a (neighbour, weight) pair; in a matrix, the cell holds the weight instead of 1.",
                "Direction matters too. In a directed graph, an edge from A to B does not imply an edge from B to A, so traversals follow the arrows. Forgetting direction is one of the most common graph bugs.",
              ],
            },
          ],
          visualization: {
            kind: "graph",
            mode: "bfs",
            nodes: ["A", "B", "C", "D", "E", "F"],
            edges: [
              ["A", "B"],
              ["A", "C"],
              ["B", "D"],
              ["B", "E"],
              ["C", "F"],
            ],
            start: "A",
          },
        },
        problem: {
          slug: "number-of-connected-components",
          title: "Number of Connected Components",
          description:
            "Given n nodes labelled 0 to n-1 and a list of undirected edges, return how many connected components the graph has. Two nodes are in the same component if a path joins them. The input is given as {\"n\": 5, \"edges\": [[0, 1], [1, 2], [3, 4]]}. Nodes with no edges count as components of their own.",
          difficulty: "medium",
          starterCode:
            "function countComponents(graph) {\n  // Write your solution here.\n  // graph is { n, edges }. Return the number of connected components.\n}\n\nmodule.exports = countComponents;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "{\"n\": 5, \"edges\": [[0, 1], [1, 2], [3, 4]]}", expectedOutput: "2", isHidden: false, order: 1 },
            { input: "{\"n\": 3, \"edges\": []}", expectedOutput: "3", isHidden: false, order: 2 },
            { input: "{\"n\": 1, \"edges\": []}", expectedOutput: "1", isHidden: false, order: 3 },
            { input: "{\"n\": 4, \"edges\": [[0, 1], [2, 3]]}", expectedOutput: "2", isHidden: true, order: 4 },
            { input: "{\"n\": 6, \"edges\": [[0, 1], [1, 2], [2, 3], [4, 5]]}", expectedOutput: "2", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What does an adjacency list store for each vertex?",
            options: [
              "Its coordinates",
              "The list of vertices it connects to",
              "Its weight",
              "Its distance from the root",
            ],
            correctIndex: 1,
            explanation:
              "An adjacency list maps each vertex to its neighbours — the edges that actually exist.",
            order: 1,
          },
          {
            question: "How much space does an adjacency matrix use for V vertices?",
            options: ["O(V)", "O(V + E)", "O(V²)", "O(E)"],
            correctIndex: 2,
            explanation:
              "The matrix is a V × V grid, so it costs O(V²) space even when the graph has few edges.",
            order: 2,
          },
          {
            question: "Which representation is the usual default for a sparse graph?",
            options: [
              "Adjacency matrix",
              "Adjacency list",
              "Edge list sorted by weight",
              "A binary tree",
            ],
            correctIndex: 1,
            explanation:
              "Sparse graphs have far fewer edges than V², so the list's O(V + E) space wins easily.",
            order: 3,
          },
          {
            question: "In a directed graph, an edge from A to B means:",
            options: [
              "B also connects to A",
              "You can travel from A to B, but not necessarily back",
              "A and B are the same node",
              "The edge has no direction",
            ],
            correctIndex: 1,
            explanation:
              "Directed edges are one-way. The reverse edge exists only if it is listed separately.",
            order: 4,
          },
          {
            question: "Checking whether a specific edge exists is O(1) in which representation?",
            options: [
              "Adjacency list",
              "Adjacency matrix",
              "Edge list",
              "Both list and matrix",
            ],
            correctIndex: 1,
            explanation:
              "In a matrix you read one cell. In a list you may have to scan a vertex's neighbours.",
            order: 5,
          },
        ],
      },
      {
        slug: "breadth-first-search",
        title: "Breadth-First Search",
        description:
          "Explore level by level with a queue. The shortest path in an unweighted graph falls out for free.",
        order: 2,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "Level by level, with a queue",
              paragraphs: [
                "Breadth-first search (BFS) explores a graph in waves: first the start node, then all of its neighbours, then all of their neighbours, and so on. Each wave is one step farther from the start.",
                "A queue makes this happen naturally. Take the front node, visit its unvisited neighbours, and enqueue them. The queue always hands back the node that has waited longest, which is exactly the next node in level order.",
              ],
            },
            {
              title: "The visited set stops the loops",
              paragraphs: [
                "Graphs can have cycles, so BFS marks each node visited the moment it is enqueued — not when it is dequeued. Marking late lets the same node be enqueued many times by different neighbours.",
                "Marking at enqueue time guarantees each node enters the queue once. The total work is O(V + E): every vertex is processed once and every edge is examined once.",
              ],
            },
            {
              title: "Shortest path comes free",
              paragraphs: [
                "Because BFS visits nodes in order of distance from the start, the first time it reaches a node, it has done so by the shortest possible route — as long as every edge costs the same.",
                "That is why BFS is the shortest-path algorithm for unweighted graphs. Record each node's parent (or its distance) as you enqueue it, and you can rebuild the path afterwards.",
              ],
            },
            {
              title: "BFS versus DFS in one sentence",
              paragraphs: [
                "BFS spreads out evenly and finds the closest thing first; DFS dives deep down one branch before trying another. BFS answers 'what is nearest?', DFS answers 'is there a path, and what does it look like?'",
                "BFS needs a queue and O(V) memory for the frontier; DFS needs a stack (or recursion) and O(height) memory. Choose by the question, not by habit.",
              ],
            },
            {
              title: "The classic mistake: forgetting to mark visited",
              paragraphs: [
                "Without a visited set, BFS on a graph with a cycle loops forever, re-enqueuing the same nodes. On a tree this cannot happen, which is why the bug often survives testing on trees and only appears on real graphs.",
                "Always mark visited when you enqueue, and always check visited before you enqueue. Those two lines are the difference between a search and an infinite loop.",
              ],
            },
          ],
          visualization: {
            kind: "graph",
            mode: "bfs",
            nodes: ["A", "B", "C", "D", "E", "F"],
            edges: [
              ["A", "B"],
              ["A", "C"],
              ["B", "D"],
              ["B", "E"],
              ["C", "F"],
              ["E", "F"],
            ],
            start: "A",
          },
        },
        problem: {
          slug: "shortest-path-unweighted-graph",
          title: "Shortest Path in an Unweighted Graph",
          description:
            "Given an undirected, unweighted graph and a target node, return the length (number of edges) of the shortest path from node 0 to the target, or -1 if the target cannot be reached. The input is given as {\"n\": 5, \"edges\": [[0, 1], [0, 2], [1, 3], [2, 4]], \"target\": 4}. Use breadth-first search.",
          difficulty: "medium",
          starterCode:
            "function shortestPath(graph) {\n  // Write your solution here.\n  // graph is { n, edges, target }. Return the shortest path length, or -1.\n}\n\nmodule.exports = shortestPath;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "{\"n\": 5, \"edges\": [[0, 1], [0, 2], [1, 3], [2, 4]], \"target\": 4}", expectedOutput: "2", isHidden: false, order: 1 },
            { input: "{\"n\": 5, \"edges\": [[0, 1], [0, 2], [1, 3], [2, 4]], \"target\": 3}", expectedOutput: "2", isHidden: false, order: 2 },
            { input: "{\"n\": 3, \"edges\": [[0, 1]], \"target\": 2}", expectedOutput: "-1", isHidden: false, order: 3 },
            { input: "{\"n\": 4, \"edges\": [[0, 1], [1, 2], [2, 3]], \"target\": 3}", expectedOutput: "3", isHidden: true, order: 4 },
            { input: "{\"n\": 2, \"edges\": [[0, 1]], \"target\": 0}", expectedOutput: "0", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "Which data structure does BFS use to order its visits?",
            options: ["A stack", "A queue", "A heap", "A hash map"],
            correctIndex: 1,
            explanation:
              "The queue returns the longest-waiting node first, which produces the level-by-level order.",
            order: 1,
          },
          {
            question: "When should a node be marked visited in BFS?",
            options: [
              "When it is dequeued",
              "When it is enqueued",
              "When its neighbours are visited",
              "Never — BFS does not need a visited set",
            ],
            correctIndex: 1,
            explanation:
              "Marking at enqueue time stops the same node being added many times by different neighbours.",
            order: 2,
          },
          {
            question: "What does BFS guarantee in an unweighted graph?",
            options: [
              "It visits every node exactly once",
              "The first time it reaches a node, the path is the shortest possible",
              "It uses less memory than DFS",
              "It never revisits a node",
            ],
            correctIndex: 1,
            explanation:
              "Level-by-level order means nodes are reached in increasing distance, so the first arrival is via a shortest path.",
            order: 3,
          },
          {
            question: "What is the time complexity of BFS on a graph with V vertices and E edges?",
            options: ["O(V)", "O(E)", "O(V + E)", "O(V × E)"],
            correctIndex: 2,
            explanation:
              "Each vertex is processed once and each edge is examined once, giving O(V + E).",
            order: 4,
          },
          {
            question: "BFS is the right choice when the question is:",
            options: [
              "Is there a path at all?",
              "What is the nearest node that satisfies a condition?",
              "How deep does this branch go?",
              "List the nodes in sorted order",
            ],
            correctIndex: 1,
            explanation:
              "BFS explores by distance, so it finds the closest match first. Depth-first search is the better tool for the other questions.",
            order: 5,
          },
        ],
      },
      {
        slug: "depth-first-search-and-topological-sort",
        title: "Depth-First Search & Topological Sort",
        description:
          "Go deep before going wide, and use the finishing order to line up tasks that depend on each other.",
        order: 3,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "Go deep before going wide",
              paragraphs: [
                "Depth-first search (DFS) follows one branch as far as it goes before backtracking to try the next branch. It is the explore-the-maze strategy: keep going until you hit a dead end, then back up.",
                "Recursion is the natural way to write it — each call explores one neighbour — but an explicit stack works too. Either way, the shape is the same: down first, across later.",
              ],
            },
            {
              title: "Three colours keep it honest",
              paragraphs: [
                "DFS is often described with three states per node: white (unvisited), grey (currently being explored, still on the recursion stack), and black (finished).",
                "The colours matter because they distinguish two kinds of already-seen node: a grey neighbour means you have found a cycle (an edge back to an ancestor), while a black neighbour is just a node you finished earlier. Without that distinction, cycle detection gives false positives.",
              ],
            },
            {
              title: "Finishing times are useful data",
              paragraphs: [
                "The order in which nodes finish (turn black) is not random: it records the structure of the search. A node's finishing time is later than the finishing times of everything in its subtree.",
                "Topological sort is built directly on this fact, and so is finding strongly connected components. The finish order is the hidden output of DFS.",
              ],
            },
            {
              title: "Topological sort: tasks in dependency order",
              paragraphs: [
                "Given tasks with prerequisites — course B needs course A first — a topological sort lists them so every prerequisite comes before the task that needs it. It only exists when the graph has no cycles.",
                "The DFS way: run DFS, and prepend each node to the answer when it finishes. A node finishes only after all of its dependencies have finished, so the prepended order respects every prerequisite.",
              ],
            },
            {
              title: "A cycle means no valid order",
              paragraphs: [
                "If the graph has a cycle — A needs B and B needs A — no ordering can satisfy both, so topological sort is impossible. DFS detects this when it meets a grey node.",
                "In practice, that detection is the point: a build system or course planner that finds a cycle has found a real error in the dependency list, and it should report it rather than guess.",
              ],
            },
          ],
          visualization: {
            kind: "graph",
            mode: "dfs",
            nodes: ["A", "B", "C", "D", "E", "F"],
            edges: [
              ["A", "B"],
              ["A", "C"],
              ["B", "D"],
              ["B", "E"],
              ["C", "F"],
              ["E", "F"],
            ],
            start: "A",
          },
        },
        problem: {
          slug: "course-schedule",
          title: "Course Schedule",
          description:
            "There are numCourses courses labelled 0 to numCourses - 1. You are given prerequisites as pairs [a, b], meaning you must take course b before course a. Return true if you can finish all courses, or false if the prerequisites contain a cycle that makes it impossible. The input is given as {\"numCourses\": 2, \"prerequisites\": [[1, 0]]}.",
          difficulty: "medium",
          starterCode:
            "function canFinish(input) {\n  // Write your solution here.\n  // input is { numCourses, prerequisites }. Return true or false.\n}\n\nmodule.exports = canFinish;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "{\"numCourses\": 2, \"prerequisites\": [[1, 0]]}", expectedOutput: "true", isHidden: false, order: 1 },
            { input: "{\"numCourses\": 2, \"prerequisites\": [[1, 0], [0, 1]]}", expectedOutput: "false", isHidden: false, order: 2 },
            { input: "{\"numCourses\": 3, \"prerequisites\": []}", expectedOutput: "true", isHidden: false, order: 3 },
            { input: "{\"numCourses\": 3, \"prerequisites\": [[0, 1], [1, 2]]}", expectedOutput: "true", isHidden: true, order: 4 },
            { input: "{\"numCourses\": 4, \"prerequisites\": [[1, 0], [2, 1], [3, 2], [1, 3]]}", expectedOutput: "false", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What does DFS do differently from BFS?",
            options: [
              "It visits nodes level by level",
              "It follows one branch as deep as possible before backtracking",
              "It uses a queue",
              "It always finds the shortest path",
            ],
            correctIndex: 1,
            explanation:
              "DFS dives deep down one branch first; BFS spreads out level by level.",
            order: 1,
          },
          {
            question: "In the three-colour scheme, what does a grey node mean?",
            options: [
              "Unvisited",
              "Currently being explored (on the recursion stack)",
              "Finished",
              "Unreachable",
            ],
            correctIndex: 1,
            explanation:
              "Grey means the node was entered but not yet finished — it is still an ancestor of the current search path.",
            order: 2,
          },
          {
            question: "How does DFS detect a cycle?",
            options: [
              "It meets a node that is already black",
              "It meets a node that is still grey",
              "It runs out of memory",
              "It visits a node twice",
            ],
            correctIndex: 1,
            explanation:
              "An edge to a grey node points back to an ancestor on the current path — that is a cycle. A black node is just finished work.",
            order: 3,
          },
          {
            question: "What is a topological sort?",
            options: [
              "Nodes sorted by value",
              "An ordering where every prerequisite comes before the task that needs it",
              "Nodes sorted by distance from the start",
              "The order nodes finish in DFS, unchanged",
            ],
            correctIndex: 1,
            explanation:
              "A topological order respects every dependency edge. It exists only for directed acyclic graphs.",
            order: 4,
          },
          {
            question: "A topological sort is impossible when the graph:",
            options: [
              "Has more than 10 nodes",
              "Is undirected",
              "Contains a cycle",
              "Is disconnected",
            ],
            correctIndex: 2,
            explanation:
              "A cycle means two tasks each require the other first, so no ordering can satisfy both.",
            order: 5,
          },
        ],
      },
    ],
  },
  {
    slug: "sorting-and-searching",
    title: "Sorting & Searching",
    description:
      "How ordering works, why comparison sorts have a speed limit, and how binary search cuts a problem in half each step.",
    order: 6,
    lessons: [
      {
        slug: "sorting-comparison-sorts",
        title: "Sorting: Comparison Sorts",
        description:
          "Bubble, selection, and insertion sort: simple, slow, and worth understanding before the fast ones.",
        order: 1,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "Sorting means deciding an order",
              paragraphs: [
                "Sorting arranges items so each one is no larger than the next. It is one of the most studied problems in computing, because so many other algorithms — binary search, merging, grouping — need sorted input first.",
                "A comparison sort decides the order only by comparing pairs of items. Bubble, selection, insertion, merge, and quick sort are all comparison sorts, and they share a speed limit: none of them can beat O(n log n) in the worst case.",
              ],
            },
            {
              title: "Bubble sort: neighbours swap",
              paragraphs: [
                "Bubble sort walks the array comparing neighbours and swapping any pair that is out of order. After one full pass, the largest item has bubbled to the end, so the next pass can stop one item earlier.",
                "It is O(n²) in the worst case and O(n) on an already-sorted array if it stops early when a pass makes no swaps. It is stable (equal items keep their order) and easy to write, which is why it is taught first — and almost never used in production.",
              ],
            },
            {
              title: "Selection sort: pick the smallest, put it first",
              paragraphs: [
                "Selection sort scans the unsorted part for its smallest item, swaps it into the next position, and repeats. Each pass places exactly one item in its final spot.",
                "It is also O(n²), but it makes only O(n) swaps — the fewest of any comparison sort. That mattered when swapping was expensive (for example, writing to slow storage). It is not stable: a swap can move an equal item past another.",
              ],
            },
            {
              title: "Insertion sort: build the sorted part one card at a time",
              paragraphs: [
                "Insertion sort grows a sorted prefix. Take the next unsorted item and slide it left until it sits between the right neighbours — like sorting a hand of cards.",
                "It is O(n²) in the worst case, but O(n) on nearly-sorted data, and it sorts as the data arrives (online). That is why real-world hybrid sorts use insertion sort for small subarrays.",
              ],
            },
            {
              title: "Stability and why it matters",
              paragraphs: [
                "A sort is stable when equal items keep their original relative order. If you sort people by age and two people are both 30, a stable sort keeps them in the order they arrived.",
                "Stability matters when you sort by one key and then another: sorting by last name, then by first name, only works as intended if the second sort is stable. Bubble and insertion sort are stable; selection sort is not.",
              ],
            },
          ],
          visualization: {
            kind: "sorting",
            algorithm: "bubble",
            initialValues: [5, 2, 4, 6, 1, 3],
          },
        },
        problem: {
          slug: "insertion-sort",
          title: "Insertion Sort",
          description:
            "Given an array of integers, return a new array with the elements sorted in increasing order using insertion sort: grow a sorted prefix one element at a time, sliding each new element left until it sits in the right place. Do not use a built-in sort.",
          difficulty: "easy",
          starterCode:
            "function insertionSort(arr) {\n  // Write your solution here.\n  // Return a new sorted array using insertion sort.\n}\n\nmodule.exports = insertionSort;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[5, 2, 4, 6, 1, 3]", expectedOutput: "[1, 2, 3, 4, 5, 6]", isHidden: false, order: 1 },
            { input: "[]", expectedOutput: "[]", isHidden: false, order: 2 },
            { input: "[1, 2, 3]", expectedOutput: "[1, 2, 3]", isHidden: false, order: 3 },
            { input: "[3, 3, 1]", expectedOutput: "[1, 3, 3]", isHidden: true, order: 4 },
            { input: "[9, -1, 0, 4]", expectedOutput: "[-1, 0, 4, 9]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What is the worst-case time complexity of bubble, selection, and insertion sort?",
            options: ["O(n)", "O(n log n)", "O(n²)", "O(2^n)"],
            correctIndex: 2,
            explanation:
              "All three compare pairs in nested loops, giving quadratic worst-case time.",
            order: 1,
          },
          {
            question: "After one full pass of bubble sort, where is the largest item?",
            options: [
              "At the start",
              "In the middle",
              "At the end, in its final place",
              "Nowhere — bubble sort does not move it",
            ],
            correctIndex: 2,
            explanation:
              "Each pass bubbles the largest remaining item to the end of the unsorted part.",
            order: 2,
          },
          {
            question: "Which of the three sorts makes only O(n) swaps?",
            options: ["Bubble sort", "Insertion sort", "Selection sort", "All of them"],
            correctIndex: 2,
            explanation:
              "Selection sort swaps once per pass, placing one item per pass, for n swaps total.",
            order: 3,
          },
          {
            question: "Insertion sort is O(n) on what kind of input?",
            options: [
              "Reverse-sorted input",
              "Random input",
              "Already-sorted or nearly-sorted input",
              "Input with duplicates",
            ],
            correctIndex: 2,
            explanation:
              "When each new item is already in place, the inner slide does no work, so the total is linear.",
            order: 4,
          },
          {
            question: "A sort is stable when:",
            options: [
              "It never swaps equal items",
              "Equal items keep their original relative order",
              "It runs in O(n log n)",
              "It works on any input",
            ],
            correctIndex: 1,
            explanation:
              "Stability is about equal items: a stable sort never reorders them relative to each other.",
            order: 5,
          },
        ],
      },
      {
        slug: "binary-search",
        title: "Binary Search",
        description:
          "Halve the search space every step. The pattern behind searching sorted arrays, answers, and boundaries.",
        order: 2,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "Sorted input is the entry ticket",
              paragraphs: [
                "Binary search only works on sorted data. It looks at the middle element: if the target is smaller, the answer (if it exists) must be in the left half; if larger, in the right half.",
                "Each comparison discards half of what remains. That is the whole trick — and it is also why the array must be sorted first. On unsorted data, 'smaller than the middle' tells you nothing about where the target is.",
              ],
            },
            {
              title: "Halving is fast",
              paragraphs: [
                "An array of a billion sorted items needs at most 30 comparisons: 2^30 is about a billion. Linear search would need up to a billion.",
                "That O(log n) cost is why binary search is the first thing to reach for on sorted data, and why databases index their tables: an index is a sorted structure that makes lookups logarithmic.",
              ],
            },
            {
              title: "The loop invariant is the contract",
              paragraphs: [
                "Keep two bounds, lo and hi, with a promise: if the target is in the array, it lies between lo and hi. Each step picks mid, compares, and moves one bound to mid — keeping the promise true.",
                "The loop ends when lo passes hi, which means the search space is empty and the target is not there. Writing the invariant down first is how you avoid the off-by-one errors this algorithm is famous for.",
              ],
            },
            {
              title: "The famous off-by-one",
              paragraphs: [
                "The two classic bugs are computing mid wrong (use lo + (hi − lo) / 2, not (lo + hi) / 2, which can overflow in some languages) and moving the wrong bound (after comparing with mid, set lo = mid + 1 or hi = mid − 1, never lo = mid).",
                "If your loop never ends, one of those two lines is the culprit. Trace it on a two-element array — that is the smallest case that exposes both bugs.",
              ],
            },
            {
              title: "Binary search on answers, not just arrays",
              paragraphs: [
                "The pattern generalises: whenever a yes/no question is monotonic — false, false, true, true — you can binary search the boundary. 'Can we ship within D days?' or 'Is there a valid split of size k?' are binary-searchable even though no array is involved.",
                "This is called binary search on the answer, and it turns many medium problems into a loop around a simple check. The check must be O(n) or cheaper for the trick to pay off.",
              ],
            },
          ],
          visualization: {
            kind: "array",
            mode: "binary-search",
            initialValues: [1, 3, 5, 7, 9, 11, 13],
            target: 7,
          },
        },
        problem: {
          slug: "binary-search",
          title: "Binary Search",
          description:
            "Given a sorted array of integers in increasing order and a target value, return the index of the target, or -1 if the target is not in the array. The input is given as [nums, target]. Use binary search: do not scan the array one element at a time.",
          difficulty: "easy",
          starterCode:
            "function binarySearch(nums, target) {\n  // Write your solution here.\n  // Return the index of target, or -1 if it is not present.\n}\n\nmodule.exports = binarySearch;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[1, 2, 3, 4, 5, 6], 4]", expectedOutput: "3", isHidden: false, order: 1 },
            { input: "[[1, 2, 3], 7]", expectedOutput: "-1", isHidden: false, order: 2 },
            { input: "[[5], 5]", expectedOutput: "0", isHidden: false, order: 3 },
            { input: "[[1, 2, 3, 4], 1]", expectedOutput: "0", isHidden: true, order: 4 },
            { input: "[[1, 3, 5, 7, 9], 9]", expectedOutput: "4", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What must be true of the input for binary search to work?",
            options: [
              "It must contain no duplicates",
              "It must be sorted",
              "It must have an even length",
              "It must contain only positive numbers",
            ],
            correctIndex: 1,
            explanation:
              "Binary search decides which half to discard by comparing with the middle — that only makes sense on sorted data.",
            order: 1,
          },
          {
            question: "How many comparisons does binary search need at most on a sorted array of 1,000,000 items?",
            options: ["About 20", "About 1,000", "About 500,000", "About 1,000,000"],
            correctIndex: 0,
            explanation:
              "2^20 is about a million, so at most 20 halvings are needed. The cost is O(log n).",
            order: 2,
          },
          {
            question: "After comparing the target with the middle element and finding the target is larger, what do you do?",
            options: [
              "Search the left half",
              "Search the right half",
              "Stop and return -1",
              "Compare with the first element",
            ],
            correctIndex: 1,
            explanation:
              "A larger target can only be in the right half, so the left half is discarded.",
            order: 3,
          },
          {
            question: "Why is lo + (hi - lo) / 2 preferred over (lo + hi) / 2 for the midpoint?",
            options: [
              "It is faster",
              "It avoids overflow when lo and hi are large",
              "It works on unsorted arrays",
              "It returns a float",
            ],
            correctIndex: 1,
            explanation:
              "Adding two large indexes can overflow a fixed-size integer; subtracting first keeps the sum small.",
            order: 4,
          },
          {
            question: "Binary search on the answer applies when:",
            options: [
              "The input is an array of answers",
              "A yes/no question is monotonic — false, then true — over some range",
              "The answer is always 0 or 1",
              "The input is unsorted",
            ],
            correctIndex: 1,
            explanation:
              "If the predicate flips from false to true exactly once, the boundary can be found by halving, just like searching a sorted array.",
            order: 5,
          },
        ],
      },
      {
        slug: "merge-sort-and-quick-sort",
        title: "Merge Sort & Quick Sort",
        description:
          "Divide and conquer, done two ways: stable merging versus in-place partitioning, and why quick sort usually wins in practice.",
        order: 3,
        durationMinutes: 35,
        content: {
          steps: [
            {
              title: "Divide and conquer",
              paragraphs: [
                "Both algorithms split the problem in half, solve each half, and combine the results. Sorting one item is trivial; sorting a large array is just many small sorts plus one combine step.",
                "The difference is where the work happens. Merge sort does its work in the combine step (merging two sorted halves). Quick sort does its work in the split step (partitioning around a pivot).",
              ],
            },
            {
              title: "Merge sort: split, sort, merge",
              paragraphs: [
                "Merge sort splits the array in half until each piece has one item, then merges pairs back together in sorted order. Merging two sorted lists is a simple two-pointer walk: repeatedly take the smaller front item.",
                "It always runs in O(n log n) — the split is perfectly even, so the recursion depth is log n and each level does O(n) merging work. It needs O(n) extra space for the merge, and it is stable.",
              ],
            },
            {
              title: "Quick sort: pick a pivot, partition",
              paragraphs: [
                "Quick sort picks a pivot value, then partitions the array so everything smaller goes left and everything larger goes right. The pivot lands in its final place, and the two sides are sorted recursively.",
                "Partitioning is done in place with two pointers, so quick sort needs only O(log n) extra space for the recursion stack. On average it is O(n log n) and usually faster than merge sort in practice, because its inner loop is tight and cache-friendly.",
              ],
            },
            {
              title: "The worst case is a bad pivot",
              paragraphs: [
                "If the pivot is always the smallest or largest item — which happens if you always pick the first element of an already-sorted array — the split is 1 and n−1 instead of half and half, and quick sort degrades to O(n²).",
                "The fix is choosing the pivot well: pick a random element, or the median of the first, middle, and last elements. Random pivots make the worst case vanishingly unlikely, which is why library sorts use them.",
              ],
            },
            {
              title: "Which one to use",
              paragraphs: [
                "Need a guarantee and stability, or sorting a linked list where merging is cheap? Merge sort. Need raw speed on arrays and do not care about stability? Quick sort (or a hybrid like introsort, which is what most standard libraries actually run).",
                "In interviews, merge sort is the safer answer when stability matters, and quick sort is the safer answer when in-place sorting matters. Knowing why is worth more than knowing either implementation by heart.",
              ],
            },
          ],
          visualization: {
            kind: "sorting",
            algorithm: "quick",
            initialValues: [5, 2, 9, 1, 7, 3],
          },
        },
        problem: {
          slug: "merge-two-sorted-arrays",
          title: "Merge Two Sorted Arrays",
          description:
            "Given two arrays of integers, each sorted in increasing order, return a single new array containing all of their elements in increasing order. The input is given as [nums1, nums2]. Use the two-pointer merge step from merge sort: repeatedly take the smaller of the two front elements.",
          difficulty: "easy",
          starterCode:
            "function mergeSortedArrays(nums1, nums2) {\n  // Write your solution here.\n  // Return one sorted array containing all elements of both inputs.\n}\n\nmodule.exports = mergeSortedArrays;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[1, 3, 5], [2, 4, 6]]", expectedOutput: "[1, 2, 3, 4, 5, 6]", isHidden: false, order: 1 },
            { input: "[[], [1]]", expectedOutput: "[1]", isHidden: false, order: 2 },
            { input: "[[1, 2], []]", expectedOutput: "[1, 2]", isHidden: false, order: 3 },
            { input: "[[2, 2], [1, 3]]", expectedOutput: "[1, 2, 2, 3]", isHidden: true, order: 4 },
            { input: "[[-1, 0], [-2, 5]]", expectedOutput: "[-2, -1, 0, 5]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What is the core idea shared by merge sort and quick sort?",
            options: [
              "They both use a heap",
              "They both split the problem in half and combine the results",
              "They both sort in place",
              "They both need a hash table",
            ],
            correctIndex: 1,
            explanation:
              "Both are divide and conquer: split, solve the halves, and combine. They differ in where the work happens.",
            order: 1,
          },
          {
            question: "Why does merge sort need O(n) extra space?",
            options: [
              "It copies the array at every level",
              "Merging two sorted halves writes into a temporary array",
              "It stores all the pivots",
              "It builds a tree of the values",
            ],
            correctIndex: 1,
            explanation:
              "The merge step combines two sorted halves into a new array (or a temporary buffer), which costs linear extra space.",
            order: 2,
          },
          {
            question: "What does partitioning do in quick sort?",
            options: [
              "It splits the array into equal halves",
              "It rearranges the array so smaller items go left of the pivot and larger items go right",
              "It sorts the array completely",
              "It picks the median of the array",
            ],
            correctIndex: 1,
            explanation:
              "Partitioning places the pivot in its final position with smaller items before it and larger items after it.",
            order: 3,
          },
          {
            question: "When does quick sort degrade to O(n²)?",
            options: [
              "When the array has duplicates",
              "When the pivot is always the smallest or largest item",
              "When the array is short",
              "When the pivot is chosen randomly",
            ],
            correctIndex: 1,
            explanation:
              "A bad pivot makes the split 1 and n−1 instead of half and half, turning the recursion into a linear chain.",
            order: 4,
          },
          {
            question: "Which statement about stability is true?",
            options: [
              "Merge sort is stable; quick sort (basic version) is not",
              "Quick sort is stable; merge sort is not",
              "Both are stable",
              "Neither is stable",
            ],
            correctIndex: 0,
            explanation:
              "Merging takes from the left half first on ties, preserving order. Partitioning swaps items across each other, which can reorder equals.",
            order: 5,
          },
        ],
      },
    ],
  },
  {
    slug: "hashing",
    title: "Hashing",
    description:
      "Turn a key into an address and look anything up in near-constant time — if the hash function behaves.",
    order: 7,
    lessons: [
      {
        slug: "hash-tables-and-hash-functions",
        title: "Hash Tables & Hash Functions",
        description:
          "How a hash function maps keys to buckets, and what makes a hash function good or bad.",
        order: 1,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "A key turned into an address",
              paragraphs: [
                "A hash table stores key-value pairs. A hash function turns each key into a number, and that number (taken modulo the number of buckets) decides which bucket the pair lives in.",
                "To look a key up, you hash it again and go straight to its bucket. If the bucket holds one pair, you are done — no scanning, no searching. That is the O(1) average lookup hash tables are famous for.",
              ],
            },
            {
              title: "What makes a good hash function",
              paragraphs: [
                "A good hash function is deterministic (the same key always gives the same hash), fast to compute, and spreads keys evenly across the buckets. Even spread is what keeps buckets short and lookups fast.",
                "A bad hash function clusters keys into a few buckets. If everything lands in bucket 3, the table is just a slow list with extra steps, and lookups degrade to O(n).",
              ],
            },
            {
              title: "Strings need a real hash",
              paragraphs: [
                "Hashing a string means combining its characters. A common recipe is the polynomial rolling hash: start at 0, and for each character, multiply the running total by a small prime (like 31) and add the character code.",
                "The multiplication matters: without it, anagrams like 'ab' and 'ba' would hash to the same value, because addition does not care about order. Position must change the result.",
              ],
            },
            {
              title: "Average O(1) is not a promise",
              paragraphs: [
                "Hash table operations are O(1) on average, not in the worst case. The worst case is a bucket full of colliding keys, where lookup walks the whole bucket.",
                "In practice, good hash functions and resizing keep the worst case rare. But an attacker who can choose keys to force collisions — a hash-flooding attack — can turn that rare case into a denial of service, which is why real hash functions are randomised with a secret seed.",
              ],
            },
            {
              title: "Hashing is everywhere",
              paragraphs: [
                "Every object, set, and dictionary in your language is a hash table. Caches, database indexes, password storage (with a slow hash, deliberately), and checksums all rely on the same idea: turn data into a number and use it as an address.",
                "Recognising when a problem is a lookup problem is the skill. If you find yourself searching a list for a key more than once, a hash table is probably the answer.",
              ],
            },
          ],
          visualization: {
            kind: "hash",
            keys: ["apple", "banana", "cherry", "date"],
            bucketCount: 5,
          },
        },
        problem: {
          slug: "first-unique-character",
          title: "First Unique Character",
          description:
            "Given a string of lowercase letters, return the index of the first character that appears exactly once in the string, or -1 if every character repeats. Use a hash table to count frequencies, then scan once more for the first character with a count of 1.",
          difficulty: "easy",
          starterCode:
            "function firstUniqChar(s) {\n  // Write your solution here.\n  // Return the index of the first non-repeating character, or -1.\n}\n\nmodule.exports = firstUniqChar;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "\"leetcode\"", expectedOutput: "0", isHidden: false, order: 1 },
            { input: "\"loveleetcode\"", expectedOutput: "2", isHidden: false, order: 2 },
            { input: "\"aabb\"", expectedOutput: "-1", isHidden: false, order: 3 },
            { input: "\"z\"", expectedOutput: "0", isHidden: true, order: 4 },
            { input: "\"aadadaad\"", expectedOutput: "-1", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What does a hash function do?",
            options: [
              "It sorts the keys",
              "It turns a key into a bucket index",
              "It encrypts the value",
              "It counts the keys",
            ],
            correctIndex: 1,
            explanation:
              "The hash of a key, modulo the bucket count, is the address where the pair is stored.",
            order: 1,
          },
          {
            question: "What is the average lookup time of a hash table?",
            options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
            correctIndex: 2,
            explanation:
              "Hashing the key jumps straight to its bucket, so the average lookup is constant time.",
            order: 2,
          },
          {
            question: "What makes a hash function good?",
            options: [
              "It returns the same value for every key",
              "It is deterministic, fast, and spreads keys evenly",
              "It is slow so attackers cannot use it",
              "It only works on numbers",
            ],
            correctIndex: 1,
            explanation:
              "Determinism is required for lookups, speed keeps it cheap, and even spread keeps buckets short.",
            order: 3,
          },
          {
            question: "Why does a string hash multiply by a prime at each step?",
            options: [
              "To make the hash longer",
              "So that character order changes the result",
              "To avoid negative numbers",
              "To make the hash reversible",
            ],
            correctIndex: 1,
            explanation:
              "Without position weighting, anagrams would collide: addition alone cannot tell 'ab' from 'ba'.",
            order: 4,
          },
          {
            question: "If every key lands in the same bucket, lookup becomes:",
            options: ["O(1)", "O(log n)", "O(n)", "O(0)"],
            correctIndex: 2,
            explanation:
              "A single full bucket is a list, and finding a key in it means scanning — linear time.",
            order: 5,
          },
        ],
      },
      {
        slug: "hashing-patterns-counting-and-grouping",
        title: "Hashing Patterns: Counting & Grouping",
        description:
          "Frequency maps, grouping anagrams, and the two-sum family — the patterns that show up in interviews constantly.",
        order: 2,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "Count first, ask questions later",
              paragraphs: [
                "The frequency map is the workhorse pattern: one pass to count how often each value appears, then answer any question about counts in O(1) per key. First unique character, most common word, and duplicate detection all start this way.",
                "The pattern is always the same: build the map, then use it. Trying to answer the question during the first pass is how most bugs in these problems are born.",
              ],
            },
            {
              title: "Two sum: look for the complement",
              paragraphs: [
                "Two sum asks for two numbers that add to a target. For each number x, the partner you need is target − x — the complement. Keep a map from value to index as you walk, and check whether the complement is already in it.",
                "This turns an O(n²) pair search into a single O(n) pass. The map is doing the searching for you: one lookup replaces a whole inner loop.",
              ],
            },
            {
              title: "Grouping by a signature",
              paragraphs: [
                "To group anagrams, you need a signature that is the same for all anagrams and different for non-anagrams. The sorted letters of a word work: 'eat', 'tea', and 'ate' all sort to 'aet'.",
                "Use the signature as the hash key and collect the words under it. The counting version — 26 letter counts joined into a string — is faster than sorting each word, but the idea is identical.",
              ],
            },
            {
              title: "Seen sets for duplicates and pairs",
              paragraphs: [
                "A set of values seen so far answers 'have I met this before?' in O(1). Contains duplicate, the first repeated character, and the longest consecutive sequence all use this shape.",
                "The trick is what you store: sometimes the value, sometimes the value plus its index, sometimes a transformed version of it. The question decides the key.",
              ],
            },
            {
              title: "The map is the memory of the scan",
              paragraphs: [
                "In every hashing pattern, the map holds what the scan has already learned, so the current item can be decided in constant time. That is the real lesson: hash tables trade memory for speed.",
                "When you are stuck on an array or string problem, ask what you would need to remember to decide each item in one look. If the answer is a set of past values, a hash table is waiting.",
              ],
            },
          ],
          visualization: {
            kind: "hash",
            keys: ["apple", "banana", "apple", "cherry", "banana", "apple"],
            bucketCount: 5,
          },
        },
        problem: {
          slug: "two-sum",
          title: "Two Sum",
          description:
            "Given an array of integers and a target number, return the indexes of the two numbers that add up to the target, as [i, j]. You may assume exactly one solution exists, and you may not use the same element twice. Use a hash map: for each number, look up its complement (target minus the number) among the numbers you have already seen.",
          difficulty: "easy",
          starterCode:
            "function twoSum(nums, target) {\n  // Write your solution here.\n  // Return [i, j] — the indexes of the two numbers that add to target.\n}\n\nmodule.exports = twoSum;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[2, 7, 11, 15], 9]", expectedOutput: "[0, 1]", isHidden: false, order: 1 },
            { input: "[[3, 2, 4], 6]", expectedOutput: "[1, 2]", isHidden: false, order: 2 },
            { input: "[[3, 3], 6]", expectedOutput: "[0, 1]", isHidden: false, order: 3 },
            { input: "[[-1, -2, -3, -4, -5], -8]", expectedOutput: "[2, 4]", isHidden: true, order: 4 },
            { input: "[[0, 4, 3, 0], 0]", expectedOutput: "[0, 3]", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In two sum, what do you look up in the hash map for each number x?",
            options: [
              "x itself",
              "target − x (the complement)",
              "target + x",
              "The index of x",
            ],
            correctIndex: 1,
            explanation:
              "If x + y = target, then y = target − x. Checking whether the complement was seen turns the pair search into one lookup.",
            order: 1,
          },
          {
            question: "What is the time complexity of the hash-map two sum?",
            options: ["O(n²)", "O(n log n)", "O(n)", "O(1)"],
            correctIndex: 2,
            explanation:
              "One pass, one constant-time lookup per element: linear time with O(n) extra space for the map.",
            order: 2,
          },
          {
            question: "Which signature groups anagrams together?",
            options: [
              "The first letter of the word",
              "The letters of the word sorted",
              "The length of the word",
              "The last letter of the word",
            ],
            correctIndex: 1,
            explanation:
              "Anagrams have the same letters in a different order, so sorting the letters gives every anagram the same key.",
            order: 3,
          },
          {
            question: "To find the first character that appears exactly once, you first build:",
            options: [
              "A sorted copy of the string",
              "A frequency map of the characters",
              "A stack of the characters",
              "A binary search tree",
            ],
            correctIndex: 1,
            explanation:
              "Counting first, then scanning for the first character with count 1, keeps the whole solution linear.",
            order: 4,
          },
          {
            question: "What does a hash table trade for its speed?",
            options: [
              "Accuracy",
              "Memory — it stores extra data to enable O(1) lookups",
              "Simplicity of the code",
              "The ability to handle strings",
            ],
            correctIndex: 1,
            explanation:
              "Hash tables buy constant-time lookup with extra memory: the map itself, the buckets, and the stored keys.",
            order: 5,
          },
        ],
      },
      {
        slug: "collision-handling",
        title: "Collision Handling",
        description:
          "Two keys, one bucket: chaining versus open addressing, and how load factor decides when to grow the table.",
        order: 3,
        durationMinutes: 25,
        content: {
          steps: [
            {
              title: "Collisions are unavoidable",
              paragraphs: [
                "There are more possible keys than buckets, so two different keys will eventually hash to the same bucket. This is not a bug in the hash function — it is the pigeonhole principle, and every hash table must handle it.",
                "A collision does not mean the keys are equal. It means they share an address, and the table needs a rule for storing both of them in that one bucket.",
              ],
            },
            {
              title: "Chaining: a list in every bucket",
              paragraphs: [
                "Chaining stores a small list (or linked list) in each bucket. Colliding keys simply share the bucket's list, and a lookup scans that list comparing full keys until it finds the right one.",
                "Chaining is simple and never runs out of room: the table grows by adding to lists. Its weakness is that a bad hash function makes one list very long, and lookups in that list are linear.",
              ],
            },
            {
              title: "Open addressing: find another spot",
              paragraphs: [
                "Open addressing stores one pair per bucket. On a collision, it probes for the next free bucket — linear probing checks the next bucket, then the next, and so on; other schemes jump by larger steps or use a second hash.",
                "Probing keeps everything in one array, which is cache-friendly, but deleting is awkward: removing a pair leaves a hole that can break probe chains, so deleted slots are marked as tombstones instead of emptied.",
              ],
            },
            {
              title: "Load factor decides when to grow",
              paragraphs: [
                "The load factor is the number of items divided by the number of buckets. As it climbs, buckets fill up, collisions multiply, and lookups slow down.",
                "When the load factor passes a threshold (commonly 0.7 for open addressing, higher for chaining), the table rehashes: it allocates a bigger bucket array — usually twice the size — and re-inserts every item. Rehashing is O(n), but it happens rarely, so the amortised cost stays O(1).",
              ],
            },
            {
              title: "Chaining or probing? It depends",
              paragraphs: [
                "Chaining is simpler, handles high load factors gracefully, and is the default in most language runtimes. Open addressing is faster when the table is small and the load factor is low, because everything sits in one flat array.",
                "For interview purposes, chaining is the answer to reach for first. It is easier to implement correctly, and its behaviour under collisions is easier to reason about.",
              ],
            },
          ],
          visualization: {
            kind: "hash",
            keys: ["ab", "ba", "cd", "dc"],
            bucketCount: 4,
          },
        },
        problem: {
          slug: "contains-duplicate",
          title: "Contains Duplicate",
          description:
            "Given an array of integers, return true if any value appears at least twice in the array, and false if every element is distinct. Use a hash set: as you scan, check whether each value is already in the set before adding it.",
          difficulty: "easy",
          starterCode:
            "function containsDuplicate(nums) {\n  // Write your solution here.\n  // Return true if any value appears more than once, false otherwise.\n}\n\nmodule.exports = containsDuplicate;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[1, 2, 3, 1]", expectedOutput: "true", isHidden: false, order: 1 },
            { input: "[1, 2, 3, 4]", expectedOutput: "false", isHidden: false, order: 2 },
            { input: "[]", expectedOutput: "false", isHidden: false, order: 3 },
            { input: "[1, 1, 1, 3, 3, 4, 3, 2, 4, 2]", expectedOutput: "true", isHidden: true, order: 4 },
            { input: "[0]", expectedOutput: "false", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "What is a collision in a hash table?",
            options: [
              "Two keys hashing to the same bucket",
              "Two keys with the same value",
              "A bucket that is full of nulls",
              "A hash function returning 0",
            ],
            correctIndex: 0,
            explanation:
              "A collision is two different keys sharing one bucket index. It is normal and must be handled, not an error.",
            order: 1,
          },
          {
            question: "In chaining, how are colliding keys stored?",
            options: [
              "In a second hash table",
              "In a list kept inside the bucket",
              "They overwrite each other",
              "They are thrown away",
            ],
            correctIndex: 1,
            explanation:
              "Each bucket holds a list, and colliding keys are appended to it. Lookup scans the list comparing full keys.",
            order: 2,
          },
          {
            question: "What is linear probing?",
            options: [
              "Scanning the whole table for a key",
              "Checking the next bucket, then the next, until a free one is found",
              "Rehashing the table from scratch",
              "Using two hash functions at once",
            ],
            correctIndex: 1,
            explanation:
              "Linear probing is the simplest open-addressing scheme: on a collision, try bucket+1, bucket+2, and so on.",
            order: 3,
          },
          {
            question: "What is the load factor of a hash table?",
            options: [
              "The number of buckets",
              "The number of items divided by the number of buckets",
              "The number of collisions so far",
              "The size of the largest bucket",
            ],
            correctIndex: 1,
            explanation:
              "Load factor = items / buckets. It measures how full the table is and drives the decision to grow it.",
            order: 4,
          },
          {
            question: "What happens when the load factor passes its threshold?",
            options: [
              "The table deletes old items",
              "The table rehashes into a larger bucket array",
              "Lookups become O(n) forever",
              "The hash function changes",
            ],
            correctIndex: 1,
            explanation:
              "The table allocates a bigger array and re-inserts every item, restoring short buckets and fast lookups.",
            order: 5,
          },
        ],
      },
    ],
  },
  {
    slug: "dynamic-programming",
    title: "Dynamic Programming",
    description:
      "Solve a problem once, remember the answer, and reuse it. The technique behind the hardest interview questions.",
    order: 8,
    lessons: [
      {
        slug: "dynamic-programming-memoization",
        title: "Dynamic Programming: Memoization",
        description:
          "Start with plain recursion, spot the repeated work, and cache it. Fibonacci is the hello-world of DP.",
        order: 1,
        durationMinutes: 30,
        content: {
          steps: [
            {
              title: "Recursion repeats itself",
              paragraphs: [
                "Computing Fibonacci numbers recursively is simple: fib(n) = fib(n−1) + fib(n−2). But it is also shockingly slow, because the same values are computed over and over. fib(5) computes fib(3) twice, fib(2) three times, and the waste doubles with every step.",
                "The naive version takes about O(2^n) time. For n = 50 it would take years. The problem is not recursion itself — it is recomputing answers you already have.",
              ],
            },
            {
              title: "Memoization: remember what you solved",
              paragraphs: [
                "Memoization adds a cache to the recursion. Before computing fib(n), check the cache; if the answer is there, return it. If not, compute it, store it, and then return it.",
                "Every value from 0 to n is now computed exactly once, and each computation does constant work plus two cache lookups. The time drops from O(2^n) to O(n), at the cost of O(n) memory for the cache.",
              ],
            },
            {
              title: "Overlapping subproblems",
              paragraphs: [
                "Memoization only helps when subproblems overlap — when the same smaller problem appears many times in the recursion tree. Fibonacci overlaps heavily; merge sort's halves never repeat, so memoizing it would gain nothing.",
                "Overlapping subproblems is the first of the two properties that mark a DP problem. If the recursion tree has repeated nodes, caching pays off.",
              ],
            },
            {
              title: "Optimal substructure",
              paragraphs: [
                "The second property is optimal substructure: the best answer to the whole problem can be built from the best answers to its parts. The shortest path to a node goes through the shortest path to its predecessor; the cheapest way to climb n stairs ends with a step from n−1 or n−2.",
                "If the optimal solution to a problem does not contain optimal solutions to its subproblems, DP does not apply — the greedy choice or a different method is needed instead.",
              ],
            },
            {
              title: "Top-down is recursion plus a cache",
              paragraphs: [
                "Memoization is called top-down DP because it starts at the full problem and breaks it down, solving each piece on demand. You write the recursion you already understand, then add a cache.",
                "That is why it is the best first step into DP: no new way of thinking about the problem, just one new data structure. Tabulation, the bottom-up version, is the same idea with the recursion turned inside out.",
              ],
            },
          ],
          visualization: {
            kind: "dp",
            finalTable: [[0, 1, 1, 2, 3, 5, 8, 13]],
            rowLabels: ["fib(n)"],
            colLabels: ["0", "1", "2", "3", "4", "5", "6", "7"],
          },
        },
        problem: {
          slug: "climbing-stairs",
          title: "Climbing Stairs",
          description:
            "You are climbing a staircase with n steps. Each time you can climb either 1 or 2 steps. In how many distinct ways can you climb to the top? The input is a single integer n. The answer follows the Fibonacci pattern: the ways to reach step n are the ways to reach n-1 plus the ways to reach n-2.",
          difficulty: "easy",
          starterCode:
            "function climbStairs(n) {\n  // Write your solution here.\n  // Return the number of distinct ways to climb n steps.\n}\n\nmodule.exports = climbStairs;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "2", expectedOutput: "2", isHidden: false, order: 1 },
            { input: "3", expectedOutput: "3", isHidden: false, order: 2 },
            { input: "1", expectedOutput: "1", isHidden: false, order: 3 },
            { input: "5", expectedOutput: "8", isHidden: true, order: 4 },
            { input: "10", expectedOutput: "89", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "Why is naive recursive Fibonacci so slow?",
            options: [
              "Recursion itself is slow",
              "It recomputes the same values many times",
              "It uses too much memory",
              "It sorts the results each time",
            ],
            correctIndex: 1,
            explanation:
              "The recursion tree contains the same subproblems over and over — fib(3) is computed twice, fib(2) three times, and so on.",
            order: 1,
          },
          {
            question: "What does memoization add to a recursive solution?",
            options: [
              "A loop instead of recursion",
              "A cache of already-computed answers",
              "A second recursive call",
              "A sorting step",
            ],
            correctIndex: 1,
            explanation:
              "Memoization stores each subproblem's answer the first time it is computed, so later calls return it in O(1).",
            order: 2,
          },
          {
            question: "What is the time complexity of memoized Fibonacci?",
            options: ["O(2^n)", "O(n²)", "O(n)", "O(log n)"],
            correctIndex: 2,
            explanation:
              "Each value from 0 to n is computed once, with constant work per value, so the total is linear.",
            order: 3,
          },
          {
            question: "What are overlapping subproblems?",
            options: [
              "Subproblems that share variables",
              "The same smaller problem appearing many times in the recursion",
              "Subproblems that must run in parallel",
              "Subproblems with the same answer",
            ],
            correctIndex: 1,
            explanation:
              "When the recursion tree repeats nodes, caching those nodes is what makes DP faster than plain recursion.",
            order: 4,
          },
          {
            question: "What does optimal substructure mean?",
            options: [
              "The problem has only one solution",
              "The best answer to the whole problem is built from the best answers to its parts",
              "The recursion depth is small",
              "The answer is always the smallest value",
            ],
            correctIndex: 1,
            explanation:
              "DP works when an optimal solution contains optimal solutions to its subproblems — the parts combine into the whole.",
            order: 5,
          },
        ],
      },
      {
        slug: "tabulation-and-classic-patterns",
        title: "Tabulation & Classic Patterns",
        description:
          "Build the table bottom-up instead: knapsack, coin change, and the patterns that repeat across DP problems.",
        order: 2,
        durationMinutes: 35,
        content: {
          steps: [
            {
              title: "Tabulation: build the table bottom-up",
              paragraphs: [
                "Tabulation solves the smallest subproblems first and fills a table up to the answer. For Fibonacci, the table is dp[0] = 0, dp[1] = 1, and dp[i] = dp[i−1] + dp[i−2] for i from 2 to n.",
                "It gives the same O(n) time as memoization, but with no recursion and no cache lookups — just a loop. It also makes the space easy to shrink: Fibonacci only ever needs the previous two values, so the table can become two variables.",
              ],
            },
            {
              title: "The 0/1 knapsack",
              paragraphs: [
                "You have items with weights and values and a bag that holds a limited weight. Each item can be taken at most once. The table dp[i][w] is the best value using the first i items with capacity w.",
                "For each item you choose: skip it (value dp[i−1][w]) or take it (value + dp[i−1][w−weight]). The answer is the larger of the two. The table is n × capacity, and every cell is one comparison.",
              ],
            },
            {
              title: "Coin change: fewest coins",
              paragraphs: [
                "Given coin values and an amount, find the fewest coins that sum to the amount (or report that it is impossible). The table dp[a] is the fewest coins for amount a, starting with dp[0] = 0 and everything else at infinity.",
                "For each amount, try every coin: dp[a] = 1 + min(dp[a − coin]) over all coins that fit. Filling the table left to right works because every coin is smaller than the amount it builds.",
              ],
            },
            {
              title: "Patterns, not memorised solutions",
              paragraphs: [
                "Most DP problems are one of a few patterns: knapsack (take or skip), unbounded knapsack (take any number of times), subsequence (match or skip a character), and grid (come from above or from the left).",
                "Learning the patterns beats memorising solutions. When you meet a new problem, ask which pattern its choices resemble — take-or-skip, match-or-skip, or arrive-from-a-neighbour — and the recurrence usually follows.",
              ],
            },
            {
              title: "Space can usually shrink",
              paragraphs: [
                "A 2D table is the clearest way to write DP, but often only the previous row is needed. Knapsack and coin change both collapse to one row, and Fibonacci collapses to two variables.",
                "Shrink space only after the table version works. A correct 2D table that uses more memory beats a clever 1D version with an off-by-one error, and the table is easier to debug by printing it.",
              ],
            },
          ],
          visualization: {
            kind: "dp",
            finalTable: [[0, 1, 2, 3, 1, 2, 3]],
            rowLabels: ["min coins"],
            colLabels: ["0", "1", "2", "3", "4", "5", "6"],
          },
        },
        problem: {
          slug: "coin-change",
          title: "Coin Change",
          description:
            "You are given coins of different values and a total amount of money. Return the fewest number of coins needed to make up that amount. If the amount cannot be made up by any combination of the coins, return -1. You may use each coin as many times as you like. The input is given as [coins, amount].",
          difficulty: "medium",
          starterCode:
            "function coinChange(coins, amount) {\n  // Write your solution here.\n  // Return the fewest coins that make up amount, or -1.\n}\n\nmodule.exports = coinChange;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[[1, 2, 5], 11]", expectedOutput: "3", isHidden: false, order: 1 },
            { input: "[[2], 3]", expectedOutput: "-1", isHidden: false, order: 2 },
            { input: "[[1], 0]", expectedOutput: "0", isHidden: false, order: 3 },
            { input: "[[1, 3, 4], 6]", expectedOutput: "2", isHidden: true, order: 4 },
            { input: "[[2, 5, 10, 1], 27]", expectedOutput: "4", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "How does tabulation differ from memoization?",
            options: [
              "Tabulation is slower",
              "Tabulation fills a table bottom-up with a loop; memoization caches a recursion top-down",
              "Tabulation uses no memory",
              "Memoization cannot solve Fibonacci",
            ],
            correctIndex: 1,
            explanation:
              "Tabulation starts from the smallest subproblems and builds up; memoization starts from the full problem and caches on the way down.",
            order: 1,
          },
          {
            question: "In the 0/1 knapsack, what does dp[i][w] mean?",
            options: [
              "The weight of item i",
              "The best value using the first i items with capacity w",
              "The number of items that fit in capacity w",
              "The value of the ith item",
            ],
            correctIndex: 1,
            explanation:
              "Each cell is the best value achievable with a prefix of the items and a given capacity — the state the recurrence is built on.",
            order: 2,
          },
          {
            question: "In coin change, why can the table be filled left to right?",
            options: [
              "Coins are sorted",
              "Every coin is smaller than the amount it helps build, so dp[a − coin] is already known",
              "The amount is always small",
              "It cannot — the table must be filled right to left",
            ],
            correctIndex: 1,
            explanation:
              "dp[a] depends only on smaller amounts, which are already filled when moving left to right.",
            order: 3,
          },
          {
            question: "What is the recurrence for the 0/1 knapsack choice at item i and capacity w?",
            options: [
              "dp[i][w] = dp[i−1][w] + value[i]",
              "dp[i][w] = max(skip it, take it) — max(dp[i−1][w], value[i] + dp[i−1][w − weight[i]])",
              "dp[i][w] = dp[i−1][w] − weight[i]",
              "dp[i][w] = value[i] × w",
            ],
            correctIndex: 1,
            explanation:
              "Each item is either skipped or taken; the cell holds the better of the two options.",
            order: 4,
          },
          {
            question: "Why is a 2D DP table often reducible to one row?",
            options: [
              "Because the answer is always in the first row",
              "Because each row usually depends only on the previous row",
              "Because tables are slow",
              "Because the recurrence never uses the row above",
            ],
            correctIndex: 1,
            explanation:
              "When a cell only reads the row above it, the older rows can be discarded — but only after the full table version works.",
            order: 5,
          },
        ],
      },
      {
        slug: "dp-on-strings-and-grids",
        title: "DP on Strings & Grids",
        description:
          "Edit distance, longest common subsequence, and counting paths through a grid — DP in two dimensions.",
        order: 3,
        durationMinutes: 35,
        content: {
          steps: [
            {
              title: "Two dimensions, two indexes",
              paragraphs: [
                "String and grid problems have two moving parts, so the table has two dimensions: dp[i][j] describes the answer for a prefix of the first string (or row i) and a prefix of the second (or column j).",
                "The base cases are the first row and first column — one string (or side) empty. Everything else is built from the cells above, to the left, and diagonally above-left.",
              ],
            },
            {
              title: "Longest common subsequence",
              paragraphs: [
                "The longest common subsequence (LCS) of two strings is the longest sequence that appears in both, in order, not necessarily consecutively. For 'abcde' and 'ace', the LCS is 'ace' with length 3.",
                "The recurrence: if the current characters match, dp[i][j] = 1 + dp[i−1][j−1]. If they do not, dp[i][j] = max(dp[i−1][j], dp[i][j−1]) — skip a character from one string or the other. The answer sits in the bottom-right cell.",
              ],
            },
            {
              title: "Edit distance",
              paragraphs: [
                "Edit distance counts the fewest insertions, deletions, or substitutions needed to turn one string into another. It is how spell checkers measure 'how wrong' a word is.",
                "The recurrence is the same shape as LCS, with one more option: if the characters differ, dp[i][j] = 1 + min(delete, insert, substitute) — the three neighbours of the cell. A match costs 0 and takes the diagonal.",
              ],
            },
            {
              title: "Grid paths: arrive from above or the left",
              paragraphs: [
                "Counting paths through an m × n grid (moving only right or down) is DP in its simplest 2D form: the number of ways to reach a cell is the sum of the ways to reach the cell above and the cell to the left.",
                "The first row and first column are all 1s — there is only one way to walk along an edge. Fill the table row by row, and the bottom-right cell holds the answer. Obstacles are handled by writing 0 into blocked cells.",
              ],
            },
            {
              title: "Reading the recurrence off the choices",
              paragraphs: [
                "Every 2D DP recurrence is a list of the choices available at that cell. Match or skip (strings), take or leave (knapsack), come from above or the left (grids) — the cell is the best outcome over those choices, built from smaller cells.",
                "When you are stuck, write down the choices at one cell in plain words first. The recurrence is almost always a direct translation of that sentence.",
              ],
            },
          ],
          visualization: {
            kind: "dp",
            finalTable: [
              [1, 1, 1],
              [1, 2, 3],
              [1, 3, 6],
            ],
            rowLabels: ["row 0", "row 1", "row 2"],
            colLabels: ["col 0", "col 1", "col 2"],
          },
        },
        problem: {
          slug: "unique-paths",
          title: "Unique Paths",
          description:
            "A robot sits in the top-left corner of an m × n grid. It can only move down or right at each step. How many different paths lead to the bottom-right corner? The input is given as [m, n]. The number of ways to reach a cell is the sum of the ways to reach the cell above it and the cell to its left.",
          difficulty: "medium",
          starterCode:
            "function uniquePaths(m, n) {\n  // Write your solution here.\n  // Return the number of distinct paths from the top-left to the bottom-right.\n}\n\nmodule.exports = uniquePaths;\n",
          language: "javascript",
          timeLimitMs: 2000,
          memoryLimitMb: 128,
          testCases: [
            { input: "[3, 7]", expectedOutput: "28", isHidden: false, order: 1 },
            { input: "[3, 2]", expectedOutput: "3", isHidden: false, order: 2 },
            { input: "[1, 1]", expectedOutput: "1", isHidden: false, order: 3 },
            { input: "[7, 3]", expectedOutput: "28", isHidden: true, order: 4 },
            { input: "[3, 3]", expectedOutput: "6", isHidden: true, order: 5 },
          ],
        },
        quiz: [
          {
            question: "In a 2D DP table for two strings, what does dp[i][j] describe?",
            options: [
              "The answer for the full strings",
              "The answer for the first i characters of one string and the first j of the other",
              "The length of the longer string",
              "The number of matching characters so far",
            ],
            correctIndex: 1,
            explanation:
              "Each cell solves the problem for a pair of prefixes, and larger prefixes build on smaller ones.",
            order: 1,
          },
          {
            question: "In LCS, if the current characters match, what is dp[i][j]?",
            options: [
              "dp[i−1][j]",
              "1 + dp[i−1][j−1]",
              "dp[i][j−1]",
              "0",
            ],
            correctIndex: 1,
            explanation:
              "A match extends the best subsequence of the two shorter prefixes by one character — the diagonal cell plus one.",
            order: 2,
          },
          {
            question: "How many operations does edit distance allow?",
            options: [
              "Only substitutions",
              "Insert, delete, and substitute",
              "Only insertions and deletions",
              "Insert, delete, substitute, and swap",
            ],
            correctIndex: 1,
            explanation:
              "Edit distance (Levenshtein) counts the fewest inserts, deletes, or substitutions to turn one string into the other.",
            order: 3,
          },
          {
            question: "In the grid-paths problem, how many ways are there to reach a cell?",
            options: [
              "The ways to reach the cell above, times the ways to reach the cell to the left",
              "The sum of the ways to reach the cell above and the cell to the left",
              "Always 2",
              "The ways to reach the cell diagonally above-left",
            ],
            correctIndex: 1,
            explanation:
              "Every path arrives from above or from the left, so the counts add. The first row and column are all 1s.",
            order: 4,
          },
          {
            question: "How is an obstacle handled in the grid-paths table?",
            options: [
              "The cell is skipped entirely",
              "The blocked cell is written as 0, so no paths flow through it",
              "The table is rebuilt without that row",
              "Obstacles are ignored",
            ],
            correctIndex: 1,
            explanation:
              "Writing 0 into a blocked cell means it contributes no paths to its neighbours, which is exactly what a wall means.",
            order: 5,
          },
        ],
      },
    ],
  },
];

export function countLessons(allModules: ModuleSeed[]): number {
  return allModules.reduce(
    (total, courseModule) => total + courseModule.lessons.length,
    0
  );
}

export function findLesson(allModules: ModuleSeed[], slug: string) {
  for (const courseModule of allModules) {
    const lesson = courseModule.lessons.find((item) => item.slug === slug);
    if (lesson) {
      return { module: courseModule, lesson };
    }
  }
  return null;
}

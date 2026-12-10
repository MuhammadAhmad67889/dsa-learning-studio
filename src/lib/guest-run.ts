/**
 * Guest runs: sample tests checked in the visitor's own browser.
 *
 * Only the visible sample cases are used — they are already on the
 * page. Hidden tests never leave the server, and no guest code is
 * ever sent to the server to run.
 */

export interface GuestTestCase {
  input: string;
  expectedOutput: string;
  order: number;
}

export interface GuestCaseOutcome {
  /** JSON text of the returned answer, when the code ran. */
  answer?: string;
  error?: string;
}

export interface GuestCaseResult {
  order: number;
  isHidden: false;
  passed: boolean;
  input: string;
  expectedOutput: string;
  actualOutput?: string;
  error?: string;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (typeof a !== typeof b || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((item, index) => deepEqual(item, b[index]));
  }
  if (typeof a === "object") {
    const aEntries = Object.entries(a as Record<string, unknown>);
    const bRecord = b as Record<string, unknown>;
    return (
      aEntries.length === Object.keys(bRecord).length &&
      aEntries.every(([key, value]) => deepEqual(value, bRecord[key]))
    );
  }
  return false;
}

/** Same comparison the server uses: JSON by value, else trimmed text. */
export function guestOutputsMatch(actual: string, expected: string): boolean {
  const normalizedActual = actual.replace(/\r\n/g, "\n").trim();
  const normalizedExpected = expected.replace(/\r\n/g, "\n").trim();
  try {
    return deepEqual(
      JSON.parse(normalizedActual),
      JSON.parse(normalizedExpected)
    );
  } catch {
    return normalizedActual === normalizedExpected;
  }
}

/** Turns raw worker outcomes into the result rows the page shows. */
export function summarizeGuestResults(
  cases: GuestTestCase[],
  outcomes: GuestCaseOutcome[]
): { passedCount: number; totalCount: number; results: GuestCaseResult[] } {
  const results = cases.map((testCase, index) => {
    const outcome = outcomes[index] ?? { error: "The run did not finish." };
    const passed =
      outcome.answer !== undefined &&
      guestOutputsMatch(outcome.answer, testCase.expectedOutput);
    return {
      order: testCase.order,
      isHidden: false as const,
      passed,
      input: testCase.input,
      expectedOutput: testCase.expectedOutput,
      actualOutput: outcome.answer,
      error: outcome.error,
    };
  });
  return {
    passedCount: results.filter((result) => result.passed).length,
    totalCount: results.length,
    results,
  };
}

/**
 * Worker script for one guest run. It mirrors the server harness:
 * the exported function is called with the parsed JSON input, spread
 * as arguments when it takes more than one.
 */
export function buildGuestWorkerSource(code: string): string {
  return `
const module = { exports: {} };
const exports = module.exports;
${code}
self.onmessage = async (event) => {
  try {
    const input = JSON.parse(event.data);
    const exported = module.exports;
    const solve = typeof exported === "function"
      ? exported
      : Object.values(exported).find((value) => typeof value === "function");
    if (typeof solve !== "function") {
      throw new Error("Your code must export a function (module.exports = yourFunction).");
    }
    const args = Array.isArray(input) && solve.length > 1 ? input : [input];
    const answer = await solve(...args);
    self.postMessage({ answer: JSON.stringify(answer === undefined ? null : answer) });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
`;
}

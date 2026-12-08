import { describe, expect, it } from "vitest";
import {
  advancePlayback,
  clampStepIndex,
  createPlaybackState,
  delayForSpeed,
  executionLog,
  formatVariableValue,
  isPlaybackComplete,
  movePlayback,
  parseIntegerList,
  randomIntegerList,
  seekPlayback,
  setPlaybackSpeed,
  togglePlayback,
} from "../src/lib/simulation";

describe("simulation playback", () => {
  it("clamps seeks and moves to the available steps", () => {
    const state = createPlaybackState(5);
    expect(clampStepIndex(-2, 5)).toBe(0);
    expect(clampStepIndex(99, 5)).toBe(4);
    expect(seekPlayback(state, 3).index).toBe(3);
    expect(movePlayback(seekPlayback(state, 3), 9).index).toBe(4);
    expect(movePlayback(state, -1).index).toBe(0);
  });

  it("advances deterministically and stops on the last step", () => {
    let state = togglePlayback(createPlaybackState(3));
    expect(state.playing).toBe(true);
    state = advancePlayback(state);
    expect(state).toMatchObject({ index: 1, playing: true });
    state = advancePlayback(state);
    expect(state).toMatchObject({ index: 2, playing: false });
    expect(isPlaybackComplete(state)).toBe(true);
    expect(togglePlayback(state)).toMatchObject({ index: 0, playing: true });
  });

  it("maps each speed multiplier to a delay", () => {
    expect(delayForSpeed(0.25)).toBe(3600);
    expect(delayForSpeed(0.5)).toBe(1800);
    expect(delayForSpeed(1)).toBe(900);
    expect(delayForSpeed(1.5)).toBe(600);
    expect(delayForSpeed(2)).toBe(450);
    expect(delayForSpeed(3)).toBe(300);
    expect(setPlaybackSpeed(createPlaybackState(2), 2).speed).toBe(2);
  });

  it("builds an execution log up to the current step", () => {
    expect(executionLog(["start", "compare", "swap"], 1)).toEqual([
      { step: 1, label: "start", current: false },
      { step: 2, label: "compare", current: true },
    ]);
    expect(executionLog([], 0)).toEqual([]);
  });

  it("formats variable values for display", () => {
    expect(formatVariableValue(null)).toBe("none");
    expect(formatVariableValue([])).toBe("empty");
    expect(formatVariableValue([1, "A", true])).toBe("1, A, yes");
    expect(formatVariableValue(false)).toBe("no");
  });
});

describe("custom array input", () => {
  it("parses comma and space separated integers", () => {
    expect(parseIntegerList("4, 2  7,-1")).toEqual({
      ok: true,
      values: [4, 2, 7, -1],
    });
  });

  it("rejects empty, decimal, oversized, and out-of-range input", () => {
    expect(parseIntegerList("")).toMatchObject({ ok: false });
    expect(parseIntegerList("1, 2.5")).toMatchObject({ ok: false });
    expect(parseIntegerList("1 2 3", { maxCount: 2 })).toMatchObject({
      ok: false,
    });
    expect(parseIntegerList("0", { minValue: 1 })).toMatchObject({
      ok: false,
    });
  });

  it("requires ascending values when the algorithm needs them", () => {
    expect(parseIntegerList("1, 4, 3", { requireSorted: true })).toEqual({
      ok: false,
      error: "This algorithm needs the numbers in ascending order.",
    });
    expect(parseIntegerList("1, 3, 4", { requireSorted: true })).toMatchObject({
      ok: true,
    });
  });

  it("makes random input from the supplied random source", () => {
    const values = [0.9, 0.1, 0.5];
    let index = 0;
    expect(
      randomIntegerList(3, {
        sorted: true,
        random: () => values[index++],
      })
    ).toEqual([4, 16, 28]);
  });
});

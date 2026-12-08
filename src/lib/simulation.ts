export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 1.5, 2, 3] as const;

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export interface PlaybackState {
  index: number;
  total: number;
  playing: boolean;
  speed: PlaybackSpeed;
}

export interface SimulationVariable {
  name: string;
  value: string;
}

export interface ExecutionLogEntry {
  step: number;
  label: string;
  current: boolean;
}

const BASE_DELAY_MS = 900;

export function isPlaybackSpeed(value: number): value is PlaybackSpeed {
  return (PLAYBACK_SPEEDS as readonly number[]).includes(value);
}

export function delayForSpeed(speed: PlaybackSpeed): number {
  return Math.round(BASE_DELAY_MS / speed);
}

export function clampStepIndex(index: number, total: number): number {
  const safeTotal = Math.max(1, Math.floor(total) || 1);
  if (!Number.isFinite(index)) {
    return 0;
  }
  return Math.max(0, Math.min(Math.floor(index), safeTotal - 1));
}

export function createPlaybackState(
  total: number,
  speed: PlaybackSpeed = 1
): PlaybackState {
  return {
    index: 0,
    total: Math.max(1, Math.floor(total) || 1),
    playing: false,
    speed,
  };
}

export function seekPlayback(
  state: PlaybackState,
  index: number
): PlaybackState {
  return {
    ...state,
    index: clampStepIndex(index, state.total),
    playing: false,
  };
}

export function movePlayback(
  state: PlaybackState,
  change: number
): PlaybackState {
  return seekPlayback(state, state.index + change);
}

export function advancePlayback(state: PlaybackState): PlaybackState {
  const index = clampStepIndex(state.index + 1, state.total);
  return {
    ...state,
    index,
    playing: index < state.total - 1,
  };
}

export function togglePlayback(state: PlaybackState): PlaybackState {
  if (state.playing) {
    return { ...state, playing: false };
  }
  if (isPlaybackComplete(state)) {
    return { ...state, index: 0, playing: state.total > 1 };
  }
  return { ...state, playing: true };
}

export function setPlaybackSpeed(
  state: PlaybackState,
  speed: PlaybackSpeed
): PlaybackState {
  return { ...state, speed };
}

export function isPlaybackComplete(state: PlaybackState): boolean {
  return state.index >= state.total - 1;
}

export function executionLog(
  labels: readonly string[],
  currentIndex: number
): ExecutionLogEntry[] {
  if (labels.length === 0) {
    return [];
  }
  const current = clampStepIndex(currentIndex, labels.length);
  return labels.slice(0, current + 1).map((label, index) => ({
    step: index + 1,
    label,
    current: index === current,
  }));
}

export function formatVariableValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "none";
  }
  if (Array.isArray(value)) {
    return value.length === 0
      ? "empty"
      : value.map((item) => formatVariableValue(item)).join(", ");
  }
  if (typeof value === "boolean") {
    return value ? "yes" : "no";
  }
  return String(value);
}

export function simulationVariable(
  name: string,
  value: unknown
): SimulationVariable {
  return { name, value: formatVariableValue(value) };
}

export interface IntegerListOptions {
  minCount?: number;
  maxCount?: number;
  minValue?: number;
  maxValue?: number;
  requireSorted?: boolean;
}

export type IntegerListResult =
  | { ok: true; values: number[] }
  | { ok: false; error: string };

export function isSortedAscending(values: readonly number[]): boolean {
  return values.every(
    (value, index) => index === 0 || values[index - 1] <= value
  );
}

export function parseIntegerList(
  input: string,
  options: IntegerListOptions = {}
): IntegerListResult {
  const minCount = options.minCount ?? 1;
  const maxCount = options.maxCount ?? 12;
  const minValue = options.minValue ?? -99;
  const maxValue = options.maxValue ?? 99;
  const parts = input.trim().split(/[\s,]+/).filter(Boolean);

  if (parts.length < minCount) {
    return {
      ok: false,
      error: `Enter at least ${minCount} ${minCount === 1 ? "number" : "numbers"}.`,
    };
  }
  if (parts.length > maxCount) {
    return { ok: false, error: `Use at most ${maxCount} numbers.` };
  }

  const values: number[] = [];
  for (const part of parts) {
    if (!/^-?\d+$/.test(part)) {
      return { ok: false, error: `"${part}" is not a whole number.` };
    }
    const value = Number(part);
    if (value < minValue || value > maxValue) {
      return {
        ok: false,
        error: `Numbers must be from ${minValue} to ${maxValue}.`,
      };
    }
    values.push(value);
  }

  if (options.requireSorted && !isSortedAscending(values)) {
    return {
      ok: false,
      error: "This algorithm needs the numbers in ascending order.",
    };
  }
  return { ok: true, values };
}

export function randomIntegerList(
  count = 8,
  options: { sorted?: boolean; random?: () => number } = {}
): number[] {
  const random = options.random ?? Math.random;
  const values = Array.from({ length: count }, () =>
    Math.floor(random() * 30) + 1
  );
  return options.sorted ? values.sort((a, b) => a - b) : values;
}

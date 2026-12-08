"use client";

import { useId, useState } from "react";
import { parseIntegerList, randomIntegerList } from "@/lib/simulation";

export function ArrayInput({
  values,
  onApply,
  sorted = false,
  minCount = 1,
  minValue = -99,
  label = "Your numbers",
}: {
  values: number[];
  onApply: (values: number[]) => void;
  sorted?: boolean;
  minCount?: number;
  minValue?: number;
  label?: string;
}) {
  const inputId = useId();
  const [text, setText] = useState(values.join(", "));
  const [error, setError] = useState<string | null>(null);

  function apply(nextText: string) {
    const result = parseIntegerList(nextText, {
      minCount,
      maxCount: 12,
      minValue,
      maxValue: 99,
      requireSorted: sorted,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setText(result.values.join(", "));
    onApply(result.values);
  }

  function useRandom() {
    const next = randomIntegerList(8, { sorted });
    setError(null);
    setText(next.join(", "));
    onApply(next);
  }

  return (
    <div className="mb-4 rounded-control border border-border p-3">
      <label className="text-sm font-medium" htmlFor={inputId}>
        {label}
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id={inputId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply(text);
            }
          }}
          aria-invalid={error !== null}
          aria-describedby={error ? `${inputId}-error` : `${inputId}-hint`}
          className="min-h-11 min-w-56 flex-1 rounded-control border border-border-strong bg-surface px-3 py-2 font-mono text-sm text-foreground"
        />
        <button
          type="button"
          onClick={() => apply(text)}
          className="min-h-11 rounded-control border border-border-strong bg-surface px-3.5 py-2 text-sm font-medium hover:bg-surface-muted"
        >
          Use numbers
        </button>
        <button
          type="button"
          onClick={useRandom}
          className="min-h-11 rounded-control border border-border-strong bg-surface px-3.5 py-2 text-sm font-medium hover:bg-surface-muted"
        >
          Random
        </button>
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : (
        <p id={`${inputId}-hint`} className="mt-2 text-xs text-muted">
          Whole numbers separated by commas or spaces, up to 12.
          {sorted ? " Keep them in ascending order for this algorithm." : ""}
        </p>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClasses } from "./ui";

/** Copies a code snippet and confirms in place. If the clipboard is
 * unavailable, it says so instead of pretending. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={`Copy ${label}`}
      className={buttonClasses("secondary")}
    >
      {state === "copied"
        ? "✓ Copied"
        : state === "failed"
          ? "Copy failed — select the code manually"
          : "Copy"}
    </button>
  );
}

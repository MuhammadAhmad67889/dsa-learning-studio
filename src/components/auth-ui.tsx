import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, Card, buttonClasses } from "./ui";

/** Shared shell for the auth pages: one centered card inside the
 * global chrome, same look on every auth route. */
export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-md px-4 py-10 sm:py-14"
    >
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {intro ? (
          <p className="mt-2 text-sm leading-6 text-muted">{intro}</p>
        ) : null}
        <div className="mt-6">{children}</div>
        <p className="mt-6 text-center text-sm text-muted">
          <Link className="font-medium hover:underline" href="/">
            Back to DSA Learning Studio
          </Link>
        </p>
      </Card>
    </main>
  );
}

export function AuthMessage({
  kind,
  text,
}: {
  kind: "error" | "success" | "info";
  text: string;
}) {
  return (
    <Alert
      tone={kind === "error" ? "danger" : kind === "success" ? "success" : "info"}
    >
      {text}
    </Alert>
  );
}

export function TextField({
  id,
  label,
  type,
  value,
  onChange,
  autoComplete,
  required,
  placeholder,
  inputMode,
  error,
  hint,
  autoFocus,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  required?: boolean;
  placeholder?: string;
  inputMode?: "numeric" | "text" | "email";
  /** Field-level validation message, announced with the field. */
  error?: string;
  hint?: string;
  autoFocus?: boolean;
}) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        required={required}
        placeholder={placeholder}
        inputMode={inputMode}
        autoFocus={autoFocus}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-1 min-h-11 w-full rounded-control border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-faint ${
          error ? "border-danger" : "border-border-strong"
        }`}
      />
      {hint ? (
        <p id={hintId} className="mt-1 text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({
  busy,
  busyLabel,
  children,
}: {
  busy: boolean;
  busyLabel: string;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      className={buttonClasses("primary", "w-full")}
    >
      {busy ? busyLabel : children}
    </button>
  );
}

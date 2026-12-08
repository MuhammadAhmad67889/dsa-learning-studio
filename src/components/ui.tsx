import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Shared UI primitives. Every page builds from these so buttons,
 * cards, badges, and progress bars look and behave the same
 * everywhere. Colors come from the tokens in globals.css.
 */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-foreground hover:bg-accent-hover active:opacity-90",
  secondary:
    "border border-border-strong bg-surface text-foreground hover:bg-surface-muted active:bg-surface-muted",
  ghost: "text-foreground hover:bg-surface-muted active:bg-surface-muted",
  danger:
    "border border-danger bg-surface text-danger hover:bg-danger-soft active:bg-danger-soft",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  extra = ""
): string {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${extra}`.trim();
}

export function ButtonLink({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClasses(variant, className)}>
      {children}
    </Link>
  );
}

export function Card({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-card border border-border bg-surface shadow-card ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-muted",
  accent: "bg-accent-soft text-accent-soft-foreground",
  success: "bg-success-soft text-success-soft-foreground",
  warning: "bg-warning-soft text-warning-soft-foreground",
  danger: "bg-danger-soft text-danger-soft-foreground",
  info: "bg-info-soft text-info-soft-foreground",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/** Difficulty badge. Difficulty values come from problem metadata
 * ("easy" / "medium" / "hard"); anything else renders as-is. */
export function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const tone: BadgeTone =
    difficulty === "easy"
      ? "success"
      : difficulty === "medium"
        ? "warning"
        : difficulty === "hard"
          ? "danger"
          : "neutral";
  const label =
    difficulty.length > 0
      ? difficulty[0].toUpperCase() + difficulty.slice(1)
      : difficulty;
  return <Badge tone={tone}>{label}</Badge>;
}

export function ProgressBar({
  value,
  max,
  label,
  className = "",
}: {
  value: number;
  max: number;
  label: string;
  className?: string;
}) {
  const percent = max === 0 ? 0 : Math.round((value / max) * 100);
  return (
    <div
      className={`h-2 overflow-hidden rounded-full bg-surface-muted ${className}`.trim()}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
    >
      <div
        className="h-full rounded-full bg-accent"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export type AlertTone = "info" | "success" | "warning" | "danger";

const ALERT_TONES: Record<AlertTone, string> = {
  info: "border-info bg-info-soft text-info-soft-foreground",
  success: "border-success bg-success-soft text-success-soft-foreground",
  warning: "border-warning bg-warning-soft text-warning-soft-foreground",
  danger: "border-danger bg-danger-soft text-danger-soft-foreground",
};

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`rounded-card border px-4 py-3 text-sm leading-6 ${ALERT_TONES[tone]}`}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className={title ? "mt-1" : undefined}>{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-border-strong bg-surface px-6 py-10 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-control bg-surface-muted ${className}`.trim()}
    />
  );
}

/** Standard page container: one width and gutter rhythm for the
 * whole product. Wide pages (coding workspace) pass a larger max. */
export function PageContainer({
  wide = false,
  className = "",
  children,
}: {
  wide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={`mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 ${wide ? "max-w-7xl" : "max-w-6xl"
        } ${className}`.trim()}
    >
      {children}
    </main>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="max-w-3xl">
      {eyebrow ? (
        <p className="text-sm font-semibold tracking-wide text-accent uppercase">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {title}
      </h1>
      {description ? (
        <p className="mt-3 text-base leading-7 text-muted">{description}</p>
      ) : null}
      {children}
    </header>
  );
}

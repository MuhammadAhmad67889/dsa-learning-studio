"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { apiRequest } from "@/lib/api-client";
import {
  nextTheme,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ThemeName,
} from "@/lib/theme";
import { buttonClasses } from "./ui";

/**
 * Global navigation: brand, Learn / Dashboard / Practice / Cheatsheets
 * / Bookmarks, theme toggle, and account actions. Signed-in readers
 * get a profile menu; everyone gets an accessible mobile drawer.
 * The server passes only the email and role — never anything secret.
 */

export interface HeaderUser {
  email: string;
  role: string;
}

const NAV_LINKS = [
  { href: "/lessons", label: "Learn" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/practice", label: "Practice" },
  { href: "/cheatsheets", label: "Cheatsheets" },
  { href: "/bookmarks", label: "Bookmarks" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/lessons") {
    return pathname === "/lessons" || pathname.startsWith("/lessons/");
  }
  if (href === "/practice") {
    return pathname === "/practice" || pathname.startsWith("/problems/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function subscribeToTheme(onChange: () => void): () => void {
  window.addEventListener("dsa-theme-change", onChange);
  return () => window.removeEventListener("dsa-theme-change", onChange);
}

function currentTheme(): ThemeName {
  const current = document.documentElement.getAttribute("data-theme");
  return resolveTheme(
    current === "dark" || current === "light" ? current : null,
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function ThemeToggle() {
  // The data-theme attribute is the source of truth (set before first
  // paint); React just mirrors it for the button label.
  const theme = useSyncExternalStore(
    subscribeToTheme,
    currentTheme,
    () => "light" as ThemeName
  );

  function handleToggle() {
    const next = nextTheme(theme);
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the theme still
      // applies for this visit.
    }
    window.dispatchEvent(new Event("dsa-theme-change"));
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={
        theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
      }
      aria-pressed={theme === "dark"}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control text-foreground hover:bg-surface-muted"
    >
      <span aria-hidden="true" className="text-base">
        {theme === "dark" ? "☀" : "☾"}
      </span>
    </button>
  );
}

function ProfileMenu({ user }: { user: HeaderUser }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handlePointerDown(event: PointerEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    setBusy(true);
    await apiRequest("/api/auth/logout", { method: "POST" });
    setBusy(false);
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  const initial = user.email.charAt(0).toUpperCase() || "?";
  const itemClasses =
    "flex min-h-11 items-center rounded-control px-3 py-2 text-sm text-foreground hover:bg-surface-muted";

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.email}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-control px-2 py-1.5 hover:bg-surface-muted"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground"
        >
          {initial}
        </span>
        <span aria-hidden="true" className="text-xs text-muted">
          ▾
        </span>
      </button>
      {open ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Account"
          className="absolute right-0 z-50 mt-2 w-64 rounded-card border border-border bg-surface-raised p-2 shadow-raised"
        >
          <p className="truncate px-3 py-2 text-sm font-medium">
            {user.email}
          </p>
          <p className="px-3 pb-2 text-xs text-muted">
            Role: {user.role.toLowerCase()}
          </p>
          <div className="border-t border-border pt-2">
            <Link
              role="menuitem"
              className={itemClasses}
              href="/dashboard"
              onClick={() => setOpen(false)}
            >
              Dashboard
            </Link>
            <Link
              role="menuitem"
              className={itemClasses}
              href="/bookmarks"
              onClick={() => setOpen(false)}
            >
              Bookmarks
            </Link>
            <Link
              role="menuitem"
              className={itemClasses}
              href="/achievements"
              onClick={() => setOpen(false)}
            >
              Achievements
            </Link>
            <Link
              role="menuitem"
              className={itemClasses}
              href="/settings/security"
              onClick={() => setOpen(false)}
            >
              Security settings
            </Link>
            {user.role === "ADMIN" ? (
              <Link
                role="menuitem"
                className={itemClasses}
                href="/admin"
                onClick={() => setOpen(false)}
              >
                Admin
              </Link>
            ) : null}
            <button
              role="menuitem"
              type="button"
              disabled={busy}
              onClick={() => void handleSignOut()}
              className={`${itemClasses} w-full text-left disabled:opacity-50`}
            >
              {busy ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function SiteHeader({ user }: { user: HeaderUser | null }) {
  const pathname = usePathname() ?? "/";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerButtonRef = useRef<HTMLButtonElement>(null);

  // Close the drawer when navigation happens.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        drawerButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center gap-2 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2.5 rounded-control pr-2 font-semibold tracking-tight"
          aria-label="DSA Learning Studio home"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-control bg-accent font-mono text-sm font-bold text-accent-foreground"
          >
            {"</>"}
          </span>
          <span className="hidden whitespace-nowrap sm:inline">DSA Learning Studio</span>
          <span className="whitespace-nowrap sm:hidden">DSA Studio</span>
        </Link>

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-control px-3 py-2 text-sm font-medium ${active
                    ? "bg-accent-soft text-accent-soft-foreground"
                    : "text-muted hover:bg-surface-muted hover:text-foreground"
                  }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          {user ? (
            <ProfileMenu user={user} />
          ) : (
            <>
              <Link
                href="/login"
                className="hidden min-h-11 items-center rounded-control px-3 py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-foreground sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className={buttonClasses("primary", "max-sm:hidden")}
              >
                Create account
              </Link>
            </>
          )}
          <button
            ref={drawerButtonRef}
            type="button"
            onClick={() => setDrawerOpen((value) => !value)}
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav"
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control hover:bg-surface-muted lg:hidden"
          >
            <span aria-hidden="true" className="text-lg">
              {drawerOpen ? "✕" : "☰"}
            </span>
          </button>
        </div>
      </div>

      {drawerOpen ? (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="border-t border-border bg-surface px-4 py-3 lg:hidden"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center rounded-control px-3 py-2 text-base font-medium ${active
                        ? "bg-accent-soft text-accent-soft-foreground"
                        : "text-foreground hover:bg-surface-muted"
                      }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {!user ? (
            <div className="mt-3 flex gap-2 border-t border-border pt-3">
              <Link href="/login" className={buttonClasses("secondary", "flex-1")}>
                Sign in
              </Link>
              <Link href="/register" className={buttonClasses("primary", "flex-1")}>
                Create account
              </Link>
            </div>
          ) : null}
        </nav>
      ) : null}
    </header>
  );
}

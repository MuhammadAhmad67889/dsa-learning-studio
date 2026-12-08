import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import Script from "next/script";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader, type HeaderUser } from "@/components/site-header";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { sessionDb } from "@/lib/session-store";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "DSA Learning Studio",
    template: "%s · DSA Learning Studio",
  },
  description:
    "An interactive platform for learning data structures and algorithms: 8 modules, 24 lessons, one problem and one quiz per lesson.",
};

/** The header only needs the email and role. If the database cannot
 * be reached, the chrome still renders in its signed-out form instead
 * of taking the whole page down with it. */
async function headerUser(): Promise<HeaderUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
    if (!token) {
      return null;
    }
    const found = await getSessionFromCookie(
      sessionDb,
      `${SESSION_COOKIE_NAME}=${token}`
    );
    if (!found) {
      return null;
    }
    return { email: found.user.email, role: found.user.role };
  } catch {
    return null;
  }
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await headerUser();
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        {/* Sets data-theme before first paint, so a saved dark choice
 never flashes light (and the other way round). */}
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-raised"
        >
          Skip to main content
        </a>
        <SiteHeader user={user} />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-border bg-surface">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted sm:px-6">
            <p className="font-medium text-foreground">DSA Learning Studio</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
              <Link className="hover:text-foreground" href="/lessons">
                Learn
              </Link>
              <Link className="hover:text-foreground" href="/practice">
                Practice
              </Link>
              <Link className="hover:text-foreground" href="/cheatsheets">
                Cheatsheets
              </Link>
              <Link className="hover:text-foreground" href="/dashboard">
                Dashboard
              </Link>
            </nav>
            <p className="w-full text-xs leading-5 sm:w-auto sm:flex-1 sm:text-right">
              8 modules · 24 lessons · 24 problems · 24 quizzes
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}

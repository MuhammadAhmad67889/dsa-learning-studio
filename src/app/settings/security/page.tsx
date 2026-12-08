"use client";
import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api-client";
import { AuthMessage, SubmitButton, TextField } from "@/components/auth-ui";

interface PublicUser {
  id: string;
  email: string;
  role: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  createdAt: string;
}

interface SessionRow {
  id: string;
  ip: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {description}
      </p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function SecuritySettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [mfaSetup, setMfaSetup] = useState<{
    secret: string;
    otpauthUrl: string;
  } | null>(null);
  const [confirmCode, setConfirmCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [regenCode, setRegenCode] = useState("");
  const [busy, setBusy] = useState(false);

  // Fetches the account data without touching state, so both the
  // initial load and the refreshes after a change can use it.
  async function fetchAccountData(): Promise<{
    user: PublicUser;
    sessions: SessionRow[];
  } | null> {
    const me = await apiRequest<{ user: PublicUser }>("/api/auth/me");
    if (!me.ok || !me.data) {
      return null;
    }
    const sessionList = await apiRequest<{ sessions: SessionRow[] }>(
      "/api/auth/sessions"
    );
    return {
      user: me.data.user,
      sessions:
        sessionList.ok && sessionList.data ? sessionList.data.sessions : [],
    };
  }

  const load = useCallback(async () => {
    const data = await fetchAccountData();
    if (!data) {
      setNeedsLogin(true);
      setLoading(false);
      return;
    }
    setUser(data.user);
    setSessions(data.sessions);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const data = await fetchAccountData();
      if (cancelled) {
        return;
      }
      if (!data) {
        setNeedsLogin(true);
        setLoading(false);
        return;
      }
      setUser(data.user);
      setSessions(data.sessions);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function showError(message: string | null) {
    setError(message);
    setNotice(null);
  }

  function showNotice(message: string) {
    setNotice(message);
    setError(null);
  }

  async function handleSetupMfa() {
    setBusy(true);
    const result = await apiRequest<{ secret: string; otpauthUrl: string }>(
      "/api/auth/mfa/setup",
      { method: "POST", body: {} }
    );
    setBusy(false);
    if (!result.ok || !result.data) {
      showError(result.error ?? "Could not start MFA setup.");
      return;
    }
    setMfaSetup(result.data);
    showNotice(
      "Add the secret to your authenticator app, then enter a code to confirm."
    );
  }

  async function handleConfirmMfa(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await apiRequest<{ recoveryCodes: string[] }>(
      "/api/auth/mfa/confirm",
      { method: "POST", body: { code: confirmCode } }
    );
    setBusy(false);
    if (!result.ok || !result.data) {
      showError(result.error ?? "Could not confirm MFA.");
      return;
    }
    setRecoveryCodes(result.data.recoveryCodes);
    setMfaSetup(null);
    setConfirmCode("");
    await load();
    showNotice("Multi-factor authentication is now on.");
  }

  async function handleDisableMfa(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await apiRequest("/api/auth/mfa/disable", {
      method: "POST",
      body: { password: disablePassword, code: disableCode },
    });
    setBusy(false);
    if (!result.ok) {
      showError(result.error ?? "Could not turn MFA off.");
      return;
    }
    setDisablePassword("");
    setDisableCode("");
    await load();
    showNotice("Multi-factor authentication is now off.");
  }

  async function handleRegenerateCodes(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await apiRequest<{ recoveryCodes: string[] }>(
      "/api/auth/mfa/recovery-codes",
      { method: "POST", body: { code: regenCode } }
    );
    setBusy(false);
    if (!result.ok || !result.data) {
      showError(result.error ?? "Could not regenerate recovery codes.");
      return;
    }
    setRecoveryCodes(result.data.recoveryCodes);
    setRegenCode("");
    showNotice("New recovery codes issued. The old ones no longer work.");
  }

  async function handleRevokeSession(sessionId: string) {
    const result = await apiRequest("/api/auth/sessions", {
      method: "DELETE",
      body: { sessionId },
    });
    if (!result.ok) {
      showError(result.error ?? "Could not revoke that session.");
      return;
    }
    await load();
    showNotice("Session revoked.");
  }

  async function handleLogoutAll() {
    setBusy(true);
    const result = await apiRequest("/api/auth/logout-all", {
      method: "POST",
      body: {},
    });
    setBusy(false);
    if (!result.ok) {
      showError(result.error ?? "Could not sign out everywhere.");
      return;
    }
    router.push("/login");
  }

  async function handleLogout() {
    const result = await apiRequest("/api/auth/logout", {
      method: "POST",
      body: {},
    });
    if (!result.ok) {
      showError(result.error ?? "Could not sign out.");
      return;
    }
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-12 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-2xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">
            Security settings
          </h1>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            <Link className="underline underline-offset-2" href="/">
              Back to DSA Learning Studio
            </Link>
          </p>
        </header>

        {loading ? (
          <p className="text-zinc-600 dark:text-zinc-400">Loading…</p>
        ) : needsLogin || !user ? (
          <AuthMessage
            kind="info"
            text="You need to sign in to change security settings."
          />
        ) : (
          <>
            {error ? <AuthMessage kind="error" text={error} /> : null}
            {notice ? <AuthMessage kind="success" text={notice} /> : null}

            <Section
              title="Account"
              description="Your sign-in details."
            >
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Email</dt>
                  <dd className="font-medium">{user.email}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Role</dt>
                  <dd className="font-medium">{user.role}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Email verified</dt>
                  <dd className="font-medium">
                    {user.emailVerified ? (
                      "Yes"
                    ) : (
                      <Link
                        className="underline underline-offset-2"
                        href="/verify-email"
                      >
                        Not yet — verify now
                      </Link>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Multi-factor auth</dt>
                  <dd className="font-medium">
                    {user.mfaEnabled ? "On" : "Off"}
                  </dd>
                </div>
              </dl>
            </Section>

            <Section
              title="Multi-factor authentication"
              description="Add a second step to sign-in using an authenticator app (TOTP). Recovery codes let you sign in if you lose the app."
            >
              {!user.mfaEnabled && mfaSetup === null ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSetupMfa}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                >
                  {busy ? "Starting setup…" : "Set up authenticator app"}
                </button>
              ) : null}

              {!user.mfaEnabled && mfaSetup !== null ? (
                <div className="space-y-4">
                  <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    Add this account to your authenticator app with the link
                    below, or enter the secret by hand. The secret is shown
                    once — save it now if you want a backup.
                  </p>
                  <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 text-sm break-all dark:border-zinc-700 dark:bg-zinc-800">
                    <p className="font-medium">Secret</p>
                    <p className="mt-1 font-mono">{mfaSetup.secret}</p>
                    <p className="mt-3 font-medium">Setup link</p>
                    <p className="mt-1 font-mono">{mfaSetup.otpauthUrl}</p>
                  </div>
                  <form onSubmit={handleConfirmMfa} className="space-y-4">
                    <TextField
                      id="confirm-code"
                      label="6-digit code from your authenticator app"
                      type="text"
                      value={confirmCode}
                      onChange={setConfirmCode}
                      autoComplete="one-time-code"
                      required
                      placeholder="123456"
                      inputMode="numeric"
                    />
                    <SubmitButton busy={busy} busyLabel="Confirming…">
                      Confirm and turn on MFA
                    </SubmitButton>
                  </form>
                </div>
              ) : null}

              {user.mfaEnabled ? (
                <div className="space-y-6">
                  <form onSubmit={handleRegenerateCodes} className="space-y-4">
                    <TextField
                      id="regen-code"
                      label="6-digit code (to issue new recovery codes)"
                      type="text"
                      value={regenCode}
                      onChange={setRegenCode}
                      autoComplete="one-time-code"
                      required
                      placeholder="123456"
                      inputMode="numeric"
                    />
                    <SubmitButton busy={busy} busyLabel="Issuing codes…">
                      Regenerate recovery codes
                    </SubmitButton>
                  </form>
                  <form onSubmit={handleDisableMfa} className="space-y-4">
                    <TextField
                      id="disable-password"
                      label="Password"
                      type="password"
                      value={disablePassword}
                      onChange={setDisablePassword}
                      autoComplete="current-password"
                      required
                    />
                    <TextField
                      id="disable-code"
                      label="6-digit code from your authenticator app"
                      type="text"
                      value={disableCode}
                      onChange={setDisableCode}
                      autoComplete="one-time-code"
                      required
                      placeholder="123456"
                      inputMode="numeric"
                    />
                    <SubmitButton busy={busy} busyLabel="Turning off…">
                      Turn off MFA
                    </SubmitButton>
                  </form>
                </div>
              ) : null}

              {recoveryCodes !== null ? (
                <div className="mt-4 space-y-2">
                  <p className="text-sm font-medium">
                    Recovery codes — shown once. Save them somewhere safe:
                  </p>
                  <ul className="rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-800">
                    {recoveryCodes.map((code) => (
                      <li key={code}>{code}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="text-sm underline underline-offset-2"
                    onClick={() => setRecoveryCodes(null)}
                  >
                    I have saved them
                  </button>
                </div>
              ) : null}
            </Section>

            <Section
              title="Active sessions"
              description="Every browser or device currently signed in to this account. Revoking a session signs that device out."
            >
              {sessions.length === 0 ? (
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  No active sessions found.
                </p>
              ) : (
                <ul className="space-y-3">
                  {sessions.map((session) => (
                    <li
                      key={session.id}
                      className="flex items-start justify-between gap-4 rounded-md border border-zinc-200 p-3 text-sm dark:border-zinc-700"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">
                          {session.current ? "This device" : "Other device"}
                          <span className="ml-2 font-normal text-zinc-500">
                            {session.ip}
                          </span>
                        </p>
                        <p className="mt-1 break-words text-zinc-500">
                          {session.userAgent}
                        </p>
                        <p className="mt-1 text-zinc-500">
                          Signed in{" "}
                          {new Date(session.createdAt).toLocaleString()} ·
                          expires{" "}
                          {new Date(session.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={session.current}
                        onClick={() => handleRevokeSession(session.id)}
                        className="shrink-0 rounded-md border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-600 dark:hover:bg-zinc-800"
                      >
                        {session.current ? "Current" : "Revoke"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLogoutAll}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {busy ? "Signing out…" : "Sign out everywhere"}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800"
                >
                  Sign out of this device
                </button>
              </div>
            </Section>
          </>
        )}
        {needsLogin ? (
          <p className="text-center text-sm text-zinc-500">
            <Link className="underline underline-offset-2" href="/login">
              Sign in
            </Link>{" "}
            ·{" "}
            <Link className="underline underline-offset-2" href="/register">
              Create an account
            </Link>
          </p>
        ) : null}
      </main>
    </div>
  );
}

"use client";
import Link from "next/link";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api-client";
import {
  AuthMessage,
  AuthShell,
  SubmitButton,
  TextField,
} from "@/components/auth-ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const result = await apiRequest<{
      mfaRequired?: boolean;
      challengeId?: string;
      user?: unknown;
    }>("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Sign-in failed.");
      return;
    }
    if (result.data?.mfaRequired && result.data.challengeId) {
      setChallengeId(result.data.challengeId);
      return;
    }
    router.push("/");
  }

  async function handleMfaSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const result = await apiRequest("/api/auth/login/mfa", {
      method: "POST",
      body: { challengeId, code },
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Verification failed.");
      return;
    }
    router.push("/");
  }

  return (
    <AuthShell
      title="Sign in"
      intro="Sign in to track your progress, bookmarks, and quiz scores."
    >
      {error ? <AuthMessage kind="error" text={error} /> : null}
      {challengeId === null ? (
        <form
          onSubmit={handlePasswordSubmit}
          className="mt-4 space-y-4"
        >
          <TextField
            id="email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            required
            placeholder="you@example.com"
            inputMode="email"
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            required
          />
          <SubmitButton busy={busy} busyLabel="Signing in…">
            Sign in
          </SubmitButton>
          <p className="text-center text-sm text-zinc-500">
            <Link className="underline underline-offset-2" href="/forgot-password">
              Forgot your password?
            </Link>{" "}
            ·{" "}
            <Link className="underline underline-offset-2" href="/register">
              Create an account
            </Link>
          </p>
        </form>
      ) : (
        <form onSubmit={handleMfaSubmit} className="mt-4 space-y-4">
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Your account uses multi-factor authentication. Enter the 6-digit
            code from your authenticator app, or one of your 8-character
            recovery codes.
          </p>
          <TextField
            id="code"
            label="Authenticator or recovery code"
            type="text"
            value={code}
            onChange={setCode}
            autoComplete="one-time-code"
            required
            placeholder="123456"
            inputMode="numeric"
          />
          <SubmitButton busy={busy} busyLabel="Verifying…">
            Verify and sign in
          </SubmitButton>
          <p className="text-center text-sm text-zinc-500">
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => {
                setChallengeId(null);
                setCode("");
                setError(null);
              }}
            >
              Back to password sign-in
            </button>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

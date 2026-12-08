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

export function RegisterForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setConfirmError(null);
    if (password !== confirmPassword) {
      setConfirmError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    const result = await apiRequest("/api/auth/register", {
      method: "POST",
      body: { email, password },
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not create the account.");
      return;
    }
    router.push("/verify-email");
  }

  return (
    <AuthShell
      title="Create an account"
      intro="One account tracks your lessons, problems, quizzes, and streaks. Passwords need at least 8 characters, with a letter and a digit."
    >
      {error ? <AuthMessage kind="error" text={error} /> : null}
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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
          autoComplete="new-password"
          required
          hint="At least 8 characters, with a letter and a digit."
        />
        <TextField
          id="confirm-password"
          label="Confirm password"
          type="password"
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value);
            setConfirmError(null);
          }}
          error={confirmError ?? undefined}
          autoComplete="new-password"
          required
        />
        <SubmitButton busy={busy} busyLabel="Creating account…">
          Create account
        </SubmitButton>
        <p className="text-center text-sm text-muted">
          Already have an account?{" "}
          <Link className="underline underline-offset-2" href="/login">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

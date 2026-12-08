"use client";
import Link from "next/link";

import { useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "@/lib/api-client";
import {
  AuthMessage,
  AuthShell,
  SubmitButton,
  TextField,
} from "@/components/auth-ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const result = await apiRequest<{ message?: string }>(
      "/api/auth/request-password-reset",
      { method: "POST", body: { email } }
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not request a reset.");
      return;
    }
    setDone(true);
  }

  return (
    <AuthShell
      title="Reset your password"
      intro="Enter the email you signed up with. If an account exists for it, a password reset will be requested."
    >
      <AuthMessage
        kind="info"
        text="Email delivery is not connected yet, so no reset email is actually sent. A reset token is generated and, in development, printed to the server log. Until an email provider is connected, ask for a reset link through the same channel you use to reach the site owner."
      />
      <div className="mt-4">
        {error ? <AuthMessage kind="error" text={error} /> : null}
        {done ? (
          <AuthMessage
            kind="success"
            text="If an account exists for that email, a password reset was requested."
          />
        ) : (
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
            <SubmitButton busy={busy} busyLabel="Requesting reset…">
              Request password reset
            </SubmitButton>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-zinc-500">
          <Link className="underline underline-offset-2" href="/login">
            Back to sign-in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

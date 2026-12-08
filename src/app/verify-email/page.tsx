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

export default function VerifyEmailPage() {
  const [code, setCode] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const result = await apiRequest("/api/auth/verify-email", {
      method: "POST",
      body: { code },
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not verify the code.");
      return;
    }
    setDone(true);
  }

  return (
    <AuthShell
      title="Verify your email"
      intro="Enter the 6-digit code for your account. Codes expire after 15 minutes, and five wrong guesses invalidate the code."
    >
      <AuthMessage
        kind="info"
        text="Email delivery is not connected yet, so no verification email is actually sent. A code is generated when you register; in development it is printed to the server log. Until an email provider is connected, verification codes come from the site owner, not your inbox."
      />
      <div className="mt-4">
        {error ? <AuthMessage kind="error" text={error} /> : null}
        {done ? (
          <div className="space-y-4">
            <AuthMessage
              kind="success"
              text="Your email address is now verified."
            />
            <p className="text-center text-sm text-zinc-500">
              <Link className="underline underline-offset-2" href="/">
                Start learning
              </Link>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <TextField
              id="code"
              label="6-digit code"
              type="text"
              value={code}
              onChange={setCode}
              autoComplete="one-time-code"
              required
              placeholder="123456"
              inputMode="numeric"
            />
            <SubmitButton busy={busy} busyLabel="Verifying…">
              Verify email
            </SubmitButton>
            <p className="text-center text-sm text-zinc-500">
              Not signed in?{" "}
              <Link className="underline underline-offset-2" href="/login">
                Sign in first
              </Link>
            </p>
          </form>
        )}
      </div>
    </AuthShell>
  );
}

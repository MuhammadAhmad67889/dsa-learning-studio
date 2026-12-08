"use client";
import Link from "next/link";

import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { apiRequest } from "@/lib/api-client";
import {
  AuthMessage,
  AuthShell,
  SubmitButton,
  TextField,
} from "@/components/auth-ui";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") ?? "";
  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    const result = await apiRequest<{ message?: string }>(
      "/api/auth/reset-password",
      { method: "POST", body: { token, newPassword } }
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not reset the password.");
      return;
    }
    setDone(true);
  }

  return (
    <>
      {error ? <AuthMessage kind="error" text={error} /> : null}
      {done ? (
        <div className="space-y-4">
          <AuthMessage
            kind="success"
            text="Your password has been changed. All other sessions were signed out."
          />
          <p className="text-center text-sm text-zinc-500">
            <Link className="underline underline-offset-2" href="/login">
              Sign in with your new password
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <TextField
            id="token"
            label="Reset token"
            type="text"
            value={token}
            onChange={setToken}
            autoComplete="off"
            required
            placeholder="Paste the token from your reset link"
          />
          <TextField
            id="new-password"
            label="New password"
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            required
          />
          <TextField
            id="confirm-password"
            label="Confirm new password"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            required
          />
          <SubmitButton busy={busy} busyLabel="Changing password…">
            Change password
          </SubmitButton>
        </form>
      )}
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      intro="Paste the reset token from your reset link, then choose a new password. Reset links expire after one hour and work once."
    >
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}

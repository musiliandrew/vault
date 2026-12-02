"use client";

import { useState } from "react";
import Link from "next/link";
import { Logo } from "../components/Logo";
import { vaultFetch } from "../lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await vaultFetch("/auth/session/", {
        method: "POST",
        body: JSON.stringify({
          action: "reset_password",
          email,
          new_password: newPassword,
        }),
      });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "Could not reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-bg px-4 py-8 text-ink">
      <div className="mx-auto w-full max-w-6xl">
        <Link href="/" className="inline-flex items-center">
          <Logo />
        </Link>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="rounded-lg border border-line bg-bg-2 p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            Reset your password
          </h1>
          <p className="mt-1.5 text-sm text-ink-2">
            Enter your account email or handle and set a new password.
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-bad/40 bg-bad/10 px-3 py-2 text-xs text-bad">
              {error}
            </div>
          )}

          {submitted ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-md border border-ok/40 bg-ok/10 p-4 text-xs text-ok">
                ✓ Password updated for{" "}
                <strong className="font-mono">{email}</strong>. You can now sign
                in with your new password.
              </div>
              <Link
                href="/login"
                className="inline-block w-full rounded-md bg-accent px-4 py-2.5 text-center text-sm font-medium text-bg hover:bg-accent-hover"
              >
                Sign in with new password →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleReset} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-2">
                  Email address or handle
                </label>
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-2">
                  New password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-50"
              >
                {loading ? "Updating password..." : "Update password"}
              </button>
            </form>
          )}

          <div className="mt-6 text-center text-xs text-ink-2">
            Remembered your password?{" "}
            <Link href="/login" className="text-accent hover:underline">
              Back to sign in
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl text-center font-mono text-xs text-ink-2">
        .vault Security Architecture
      </div>
    </div>
  );
}

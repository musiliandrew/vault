"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "../components/Logo";
import { setAuthSession, vaultFetch } from "../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await vaultFetch<{
        user: { handle: string; onboarded: boolean };
        token?: string;
      }>("/auth/session/", {
        method: "POST",
        body: JSON.stringify({ action: "login", email, password }),
      });
      setAuthSession(res.user.handle, res.token);
      router.push(res.user.onboarded ? "/dashboard" : "/onboarding");
    } catch (err: any) {
      setError(err.message || "Unable to sign in");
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
        <div className="rounded-lg border border-line bg-bg-2 p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            Sign in to .vault
          </h1>
          <p className="mt-1.5 text-sm text-ink-2">
            Access your encrypted projects, environments, and revision history.
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-bad/40 bg-bad/10 px-3 py-2.5 text-xs text-bad">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink-2">
                Email or handle
              </label>
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com or handle"
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-ink-2">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-accent hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-[#a3b1ff] disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-2">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-accent hover:underline">
              Create a free developer account
            </Link>
          </p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl text-center font-mono text-xs text-ink-2">
        AES-256-GCM Envelope Encryption · Immutable Revision History
      </div>
    </div>
  );
}

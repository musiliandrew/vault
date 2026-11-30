"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "../components/Logo";
import { setAuthSession, vaultFetch } from "../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("andrew@vault.dev");
  const [password, setPassword] = useState("vault123");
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

  const quickSwitch = async (handle: string, userEmail: string) => {
    setLoading(true);
    setError(null);
    setEmail(userEmail);
    setPassword("vault123");
    try {
      const res = await vaultFetch<{
        user: { handle: string };
        token?: string;
      }>("/auth/session/", {
        method: "POST",
        body: JSON.stringify({
          action: "login",
          email: userEmail,
          password: "vault123",
        }),
      });
      setAuthSession(res.user.handle, res.token);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Quick sign-in failed");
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

          {/* Instant Role Testing Switcher */}
          <div className="mt-6 border-t border-line pt-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-2">
              Instant Demo Accounts (Password: vault123)
            </p>
            <div className="mt-2.5 space-y-2">
              <button
                type="button"
                onClick={() => quickSwitch("andrew", "andrew@vault.dev")}
                className="flex w-full items-center justify-between rounded-md border border-line bg-surface px-3 py-2 text-left text-xs transition-colors hover:border-accent"
              >
                <div>
                  <span className="font-medium text-ink">
                    Andrew Musili (@andrew)
                  </span>
                  <span className="block text-[11px] text-ink-2">
                    Project Owner · Full control & approves production proposals
                  </span>
                </div>
                <span className="rounded bg-accent/15 px-2 py-0.5 font-mono text-[10px] text-accent">
                  Owner →
                </span>
              </button>

              <button
                type="button"
                onClick={() => quickSwitch("kofi", "kofi@vault.dev")}
                className="flex w-full items-center justify-between rounded-md border border-line bg-surface px-3 py-2 text-left text-xs transition-colors hover:border-warn"
              >
                <div>
                  <span className="font-medium text-ink">
                    Kofi Mensah (@kofi)
                  </span>
                  <span className="block text-[11px] text-ink-2">
                    Collaborator · Direct edit on dev, requires Andrew&apos;s
                    approval on prod
                  </span>
                </div>
                <span className="rounded bg-warn/15 px-2 py-0.5 font-mono text-[10px] text-warn">
                  Collaborator →
                </span>
              </button>
            </div>
          </div>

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

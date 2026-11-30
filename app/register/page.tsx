"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "../components/Logo";
import { setAuthSession, vaultFetch } from "../lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await vaultFetch<{
        user: { handle: string };
        token?: string;
      }>("/auth/session/", {
        method: "POST",
        body: JSON.stringify({
          action: "register",
          name,
          email,
          password,
        }),
      });
      setAuthSession(res.user.handle, res.token);
      router.push("/onboarding");
    } catch (err: any) {
      setError(err.message || "Registration failed");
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
          <div className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-accent">
            Free for individual developers
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            Create your .vault account
          </h1>
          <p className="mt-1.5 text-sm text-ink-2">
            Store, version, and share your environment configurations securely.
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-bad/40 bg-bad/10 px-3 py-2.5 text-xs text-bad">
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink-2">
                Full name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Andrew Musili"
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-2">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-2">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-[#a3b1ff] disabled:opacity-50"
            >
              {loading ? "Creating vault..." : "Create account & continue →"}
            </button>
          </form>

          <div className="mt-5 border-t border-line pt-4 text-center text-xs text-ink-2">
            Already have an account?{" "}
            <Link href="/login" className="text-accent hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl text-center font-mono text-xs text-ink-2">
        No credit card required · Unlimited personal projects
      </div>
    </div>
  );
}

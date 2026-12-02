"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "../components/Logo";
import { OAuthButtons } from "../components/OAuthButtons";
import { setAuthSession, vaultFetch } from "../lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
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
        <div className="rounded-lg border border-line bg-bg-2 p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            Create your .vault account
          </h1>

          <OAuthButtons />

          {error && (
            <div className="mb-4 rounded-md border border-bad/40 bg-bad/10 px-3 py-2.5 text-xs text-bad">
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink-2">
                Full name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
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

            <div>
              <label className="block text-xs font-medium text-ink-2">
                Confirm password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className={`mt-1.5 w-full rounded-md border bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:outline-none ${
                  confirmPassword && confirmPassword !== password
                    ? "border-bad focus:border-bad"
                    : "border-line focus:border-accent"
                }`}
              />
              {confirmPassword && confirmPassword !== password && (
                <p className="mt-1 text-xs text-bad">Passwords do not match.</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {loading ? "Creating account..." : "Create account"}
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

      <div />
    </div>
  );
}

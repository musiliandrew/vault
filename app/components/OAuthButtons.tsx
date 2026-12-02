"use client";

import { useState } from "react";
import { vaultFetch } from "../lib/api";

type Provider = "google" | "github";

function GoogleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.53.1.72-.23.72-.51 0-.25-.01-.92-.01-1.8-2.92.63-3.54-1.41-3.54-1.41-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.61 2.46 1.14 3.06.87.09-.68.37-1.14.67-1.41-2.33-.26-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.11-.26-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10.1 10.1 0 0 1 5.26 0c2-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.52.1 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.71.97.71 1.95 0 1.41-.01 2.54-.01 2.89 0 .28.19.61.72.51A10.51 10.51 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z"
      />
    </svg>
  );
}

export function OAuthButtons() {
  const [busyProvider, setBusyProvider] = useState<Provider | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleOAuthClick = async (provider: Provider) => {
    const label = provider === "google" ? "Google" : "GitHub";
    setBusyProvider(provider);
    setNotice(null);
    try {
      const res = await vaultFetch<{
        available?: boolean;
        coming_soon?: boolean;
        authorize_url?: string;
        message?: string;
      }>("/auth/oauth/", {
        method: "POST",
        body: JSON.stringify({ provider }),
      });

      if (res.available && res.authorize_url) {
        window.location.href = res.authorize_url;
        return;
      }
      setNotice(res.message || `Continue with ${label} — Coming Soon`);
    } catch {
      setNotice(`Continue with ${label} — Coming Soon`);
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <div className="mt-6 space-y-2.5">
      <button
        type="button"
        disabled={busyProvider !== null}
        onClick={() => handleOAuthClick("google")}
        className="flex w-full items-center justify-center gap-2.5 rounded-md border border-line bg-bg px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface disabled:opacity-60"
      >
        <GoogleIcon />
        <span>
          {busyProvider === "google" ? "Connecting..." : "Continue with Google"}
        </span>
      </button>

      <button
        type="button"
        disabled={busyProvider !== null}
        onClick={() => handleOAuthClick("github")}
        className="flex w-full items-center justify-center gap-2.5 rounded-md border border-line bg-bg px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface disabled:opacity-60"
      >
        <GitHubIcon />
        <span>
          {busyProvider === "github" ? "Connecting..." : "Continue with GitHub"}
        </span>
      </button>

      {notice && (
        <div className="rounded-md border border-accent/30 bg-accent/10 px-3 py-2 text-center font-mono text-xs text-accent">
          {notice}
        </div>
      )}

      <div className="relative py-2">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-line" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-bg-2 px-2.5 font-mono text-[11px] uppercase tracking-wider text-ink-2">
            or
          </span>
        </div>
      </div>
    </div>
  );
}

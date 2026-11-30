"use client";

import { useEffect, useState } from "react";
import { vaultFetch } from "../../lib/api";

export default function SettingsPage() {
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    vaultFetch("/auth/session/").then(setSession);
  }, []);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Account & Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          Manage your developer profile and workspace configuration.
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-line bg-bg-2 p-6 text-xs">
        <div>
          <span className="text-ink-2">Active User:</span>
          <p className="mt-1 font-mono text-sm text-ink">
            {session?.user?.name} (@{session?.user?.handle})
          </p>
        </div>
        <div>
          <span className="text-ink-2">Email:</span>
          <p className="mt-1 font-mono text-sm text-ink">
            {session?.user?.email}
          </p>
        </div>
        <div>
          <span className="text-ink-2">Workspace:</span>
          <p className="mt-1 font-mono text-sm text-ink">
            {session?.workspace?.name} ({session?.workspace?.slug})
          </p>
        </div>
        <div>
          <span className="text-ink-2">Backend Engine:</span>
          <p className="mt-1 font-mono text-sm text-ok">
            Django 6.1 REST Framework · AES-256-GCM Envelope Encryption
          </p>
        </div>
      </div>
    </div>
  );
}

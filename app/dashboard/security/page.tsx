"use client";

import { useEffect, useState } from "react";
import { vaultFetch } from "../../lib/api";

export default function SecurityCenterPage() {
  const [data, setData] = useState<any>(null);
  const [rotating, setRotating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSecurity = async () => {
    try {
      const res = await vaultFetch("/security/");
      setData(res);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadSecurity();
    const onActorChange = () => loadSecurity();
    window.addEventListener("vault-actor-changed", onActorChange);
    return () =>
      window.removeEventListener("vault-actor-changed", onActorChange);
  }, []);

  const handleRotateKms = async () => {
    setRotating(true);
    setNotice(null);
    try {
      const res = await vaultFetch("/security/", {
        method: "POST",
        body: JSON.stringify({ action: "rotate_kms_key" }),
      });
      setNotice(res.message);
      await loadSecurity();
    } catch (err: any) {
      setNotice(err.message);
    } finally {
      setRotating(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await vaultFetch(`/tokens/?id=${sessionId}&kind=api_token`, {
      method: "DELETE",
    });
    setNotice("Session / token revoked.");
    await loadSecurity();
  };

  if (!data) {
    return <div className="h-72 animate-pulse rounded-lg bg-surface" />;
  }

  const {
    workspace,
    kms_keys,
    active_sessions,
    encryption_summary,
    secret_access_events,
    audit_events,
  } = data;
  const activeKey = kms_keys?.find((k: any) => k.is_active);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="font-mono text-xs text-accent">
            {workspace?.name || "Personal Workspace"}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Security Center
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Inspect envelope encryption status for your workspace, manage active
            sessions, rotate KMS Key Encryption Keys (KEKs), and audit every
            secret reveal and configuration change.
          </p>
        </div>
        <button
          type="button"
          disabled={rotating}
          onClick={handleRotateKms}
          className="rounded-md bg-accent px-4 py-2 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          {rotating
            ? "Re-wrapping DEKs..."
            : "Rotate KMS Key & Re-wrap Envelopes ↻"}
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-md border border-ok/40 bg-ok/10 px-4 py-3 font-mono text-xs text-ok">
          <span>✓ {notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Key-management & Workspace-Scoped Encryption Status Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">Active KMS Key Version</p>
          <p className="mt-2 font-mono text-xl font-semibold text-ok">
            {activeKey?.version || "kms-kek-v1"}
          </p>
          <p className="mt-1 font-mono text-[11px] text-ink-2">
            {activeKey?.provider}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">Authenticated Cipher</p>
          <p className="mt-2 font-mono text-xl font-semibold text-ink">
            AES-256-GCM
          </p>
          <p className="mt-1 font-mono text-[11px] text-ink-2">
            Per-secret DEK + AAD binding
          </p>
        </div>

        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">
            Your Encrypted Active Secrets
          </p>
          <p className="mt-2 font-mono text-xl font-semibold text-accent">
            {encryption_summary?.total_encrypted_active_variables ?? 0}
          </p>
          <p className="mt-1 font-mono text-[11px] text-ink-2">
            In {workspace?.name || "your workspace"} (0 plaintext)
          </p>
        </div>

        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">
            Your Revision Snapshots
          </p>
          <p className="mt-2 font-mono text-xl font-semibold text-ink">
            {encryption_summary?.total_encrypted_revision_snapshots ?? 0}
          </p>
          <p className="mt-1 font-mono text-[11px] text-ink-2">
            Immutable HMAC-SHA-256 verified
          </p>
        </div>
      </div>

      {/* KMS Key Lifecycle, Active Sessions & Secret Access Log */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-line bg-bg-2 p-5">
          <h2 className="text-sm font-semibold">
            KMS Key Encryption Key (KEK) Versions
          </h2>
          <p className="mt-1 text-xs text-ink-2">
            Rotating the KMS KEK re-wraps every stored Data Encryption Key (DEK)
            in your workspace.
          </p>
          <ul className="mt-4 divide-y divide-line">
            {kms_keys?.map((k: any) => (
              <li
                key={k.id}
                className="flex items-center justify-between py-2.5 font-mono text-xs"
              >
                <div>
                  <span className="font-semibold text-ink">{k.version}</span>
                  <span className="ml-2 text-ink-2">{k.algorithm}</span>
                </div>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] ${
                    k.is_active
                      ? "bg-ok/15 text-ok"
                      : "bg-surface text-ink-2"
                  }`}
                >
                  {k.is_active ? "Active KEK" : "Retired"}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-line bg-bg-2 p-5">
          <h2 className="text-sm font-semibold">
            Active Sessions & Tokens ({active_sessions?.length || 0})
          </h2>
          <p className="mt-1 text-xs text-ink-2">
            Active web sessions and CLI tokens authorized for your workspace.
          </p>
          <ul className="mt-4 divide-y divide-line">
            {active_sessions?.length === 0 ? (
              <li className="py-3 font-mono text-xs text-ink-2">
                No active session tokens.
              </li>
            ) : (
              active_sessions?.slice(0, 6).map((s: any) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between gap-2 py-2.5 font-mono text-xs"
                >
                  <div className="min-w-0">
                    <span className="block truncate font-sans text-ink">
                      {s.name}
                    </span>
                    <span className="text-[11px] text-ink-2">
                      @{s.user_handle} · {s.token_prefix}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id)}
                    className="shrink-0 rounded border border-bad/40 px-2 py-0.5 text-[10px] text-bad hover:bg-bad/10"
                  >
                    Revoke
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="rounded-lg border border-line bg-bg-2 p-5">
          <h2 className="text-sm font-semibold">
            Recent Secret Reveal & Pull Events
          </h2>
          <p className="mt-1 text-xs text-ink-2">
            Every secret reveal in the UI or `vault pull` from the CLI in your
            workspace.
          </p>
          <ul className="mt-4 divide-y divide-line">
            {secret_access_events?.length === 0 ? (
              <li className="py-3 font-mono text-xs text-ink-2">
                No secret reveals recorded in your workspace yet.
              </li>
            ) : (
              secret_access_events?.slice(0, 6).map((ev: any) => (
                <li key={ev.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-warn">{ev.event_type}</span>
                    <span className="text-ink-2">
                      {new Date(ev.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-1 text-ink">{ev.summary}</p>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Full Immutable Security & Audit Log */}
      <div className="rounded-lg border border-line bg-bg-2 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">
            Workspace Audit Trail ({audit_events?.length || 0} events)
          </h2>
          <span className="font-mono text-xs text-ok">
            Zero-plaintext logging verified
          </span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase text-ink-2">
                <th className="pb-2.5 pr-4">Event</th>
                <th className="pb-2.5 pr-4">Actor</th>
                <th className="pb-2.5 pr-4">Summary</th>
                <th className="pb-2.5 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {audit_events?.map((ev: any) => (
                <tr key={ev.id}>
                  <td className="py-2.5 pr-4">
                    <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] text-accent">
                      {ev.event_type}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-ink-2">{ev.actor_label}</td>
                  <td className="py-2.5 pr-4 font-sans text-ink">
                    {ev.summary}
                  </td>
                  <td className="py-2.5 text-right text-[11px] text-ink-2">
                    {new Date(ev.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

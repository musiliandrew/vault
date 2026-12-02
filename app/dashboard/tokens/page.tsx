"use client";

import { useEffect, useState } from "react";
import { vaultFetch } from "../../lib/api";

export default function TokensAndMachinesPage() {
  const [data, setData] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [tokenName, setTokenName] = useState("");
  const [kind, setKind] = useState<"api_token" | "machine_identity">(
    "api_token"
  );
  const [projectSlug, setProjectSlug] = useState("");
  const [envSlug, setEnvSlug] = useState("production");
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(
    null
  );

  const loadTokens = async () => {
    const [tokRes, dashRes] = await Promise.all([
      vaultFetch("/tokens/"),
      vaultFetch("/dashboard/"),
    ]);
    setData(tokRes);
    const projs = dashRes.projects || [];
    setProjects(projs);
    if (projs.length > 0 && !projectSlug) {
      setProjectSlug(projs[0].slug);
    }
  };

  useEffect(() => {
    loadTokens();
    const onActorChange = () => loadTokens();
    window.addEventListener("vault-actor-changed", onActorChange);
    return () =>
      window.removeEventListener("vault-actor-changed", onActorChange);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await vaultFetch("/tokens/", {
      method: "POST",
      body: JSON.stringify({
        kind,
        name: tokenName || "CLI Token",
        project_slug: projectSlug,
        environment_slug: envSlug,
      }),
    });
    setNewlyCreatedToken(res.raw_token);
    setTokenName("");
    await loadTokens();
  };

  const handleRevoke = async (id: string, itemKind: string) => {
    await vaultFetch(`/tokens/?id=${id}&kind=${itemKind}`, {
      method: "DELETE",
    });
    await loadTokens();
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">
          API Tokens & Machine Identities
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          Issue scoped credentials for `@vault/cli` and CI/CD deployment
          pipelines. Raw tokens are displayed only once upon creation and stored
          as SHA-256 hashes.
        </p>
      </div>

      {newlyCreatedToken && (
        <div className="rounded-lg border border-ok bg-ok/10 p-4 font-mono text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ok">
              ✓ Token Created — Copy Now (Never Shown Again)
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(newlyCreatedToken);
              }}
              className="rounded bg-ok px-2.5 py-1 text-bg transition-opacity hover:opacity-90"
            >
              Copy token
            </button>
          </div>
          <code className="mt-2 block break-all rounded border border-ok/30 bg-bg p-2.5 text-ink">
            {newlyCreatedToken}
          </code>
        </div>
      )}

      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-lg border border-line bg-bg-2 p-5 sm:grid-cols-4 sm:items-end"
      >
        <div>
          <label className="block text-xs text-ink-2">Credential Type</label>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as any)}
            className="mt-1.5 w-full rounded border border-line bg-bg px-3 py-2 font-mono text-xs text-ink"
          >
            <option value="api_token">Personal CLI Token</option>
            <option value="machine_identity">
              Deployment Machine Identity
            </option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-ink-2">Name / Label</label>
          <input
            type="text"
            required
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder="e.g. GitHub Actions Prod"
            className="mt-1.5 w-full rounded border border-line bg-bg px-3 py-2 font-mono text-xs text-ink"
          />
        </div>
        <div>
          <label className="block text-xs text-ink-2">
            Scoped Project / Env
          </label>
          <div className="mt-1.5 flex gap-1.5">
            <select
              value={projectSlug}
              onChange={(e) => setProjectSlug(e.target.value)}
              className="w-full rounded border border-line bg-bg px-2.5 py-2 font-mono text-xs text-ink"
            >
              {projects.length === 0 ? (
                <option value="">All workspace projects</option>
              ) : (
                projects.map((p: any) => (
                  <option key={p.id} value={p.slug}>
                    {p.slug}
                  </option>
                ))
              )}
            </select>
            {kind === "machine_identity" && (
              <select
                value={envSlug}
                onChange={(e) => setEnvSlug(e.target.value)}
                className="rounded border border-line bg-bg px-2 py-2 font-mono text-xs text-ink"
              >
                <option value="development">dev</option>
                <option value="staging">staging</option>
                <option value="production">prod</option>
              </select>
            )}
          </div>
        </div>
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
        >
          + Generate Token
        </button>
      </form>

      {/* Personal API Tokens */}
      <div className="rounded-lg border border-line bg-bg-2 p-5">
        <h2 className="text-sm font-semibold">Personal CLI & Session Tokens</h2>
        <div className="mt-4 divide-y divide-line">
          {data?.api_tokens?.length === 0 ? (
            <p className="py-3 font-mono text-xs text-ink-2">
              No personal tokens created in your workspace yet.
            </p>
          ) : (
            data?.api_tokens?.map((t: any) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 font-mono text-xs"
              >
                <div>
                  <span className="font-sans font-medium text-ink">
                    {t.name}
                  </span>
                  <span className="ml-2 rounded bg-bg px-2 py-0.5 text-accent">
                    {t.token_prefix}
                  </span>
                  <span className="ml-2 text-ink-2">
                    @{t.user_handle} · {t.project_slug}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {t.is_revoked ? (
                    <span className="rounded bg-bad/15 px-2 py-0.5 text-bad">
                      Revoked
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRevoke(t.id, "api_token")}
                      className="rounded border border-bad/40 px-2.5 py-1 text-bad hover:bg-bad/10"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Machine Identities */}
      <div className="rounded-lg border border-line bg-bg-2 p-5">
        <h2 className="text-sm font-semibold">
          Scoped Deployment Machine Identities
        </h2>
        <p className="mt-0.5 text-xs text-ink-2">
          Locked to a single project and environment for CI/CD and container
          runtimes.
        </p>
        <div className="mt-4 divide-y divide-line">
          {data?.machine_identities?.length === 0 ? (
            <p className="py-3 font-mono text-xs text-ink-2">
              No machine identities created in your workspace yet.
            </p>
          ) : (
            data?.machine_identities?.map((m: any) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 font-mono text-xs"
              >
                <div>
                  <span className="font-sans font-medium text-ink">
                    {m.name}
                  </span>
                  <span className="ml-2 rounded bg-bg px-2 py-0.5 text-ok">
                    {m.project_slug}/{m.environment_slug}
                  </span>
                  <span className="ml-2 text-ink-2">{m.token_prefix}</span>
                </div>
                <div>
                  {m.is_revoked ? (
                    <span className="rounded bg-bad/15 px-2 py-0.5 text-bad">
                      Revoked
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRevoke(m.id, "machine_identity")}
                      className="rounded border border-bad/40 px-2.5 py-1 text-bad hover:bg-bad/10"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

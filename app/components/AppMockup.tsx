"use client";

import { useState } from "react";

type EnvName = "development" | "staging" | "production";

type VariableItem = {
  k: string;
  masked: string;
  revealedValue: string;
  updated: string;
  changed?: boolean;
};

type DiffLine = { t: "+" | "~" | "-"; k: string; v: string; note?: string };

type Revision = {
  id: string;
  msg: string;
  who: string;
  approvedBy?: string;
  when: string;
  diff: DiffLine[];
};

const envConfigs: Record<
  EnvName,
  {
    dot: string;
    badge: string;
    currentRev: string;
    lastUpdated: string;
    variables: VariableItem[];
    revisions: Revision[];
    activity: string[];
  }
> = {
  production: {
    dot: "bg-ok",
    badge: "Production · Approval Protected",
    currentRev: "v12",
    lastUpdated: "2m ago",
    variables: [
      {
        k: "DATABASE_URL",
        masked: "••••••••••••",
        revealedValue: "postgresql://prod_ro:9f8a..@db.quantiq.internal:5432/core",
        updated: "3d ago",
      },
      {
        k: "JWT_SECRET",
        masked: "••••••••••••",
        revealedValue: "vlt_jwt_prod_84920a7c91e3f5b2d4019e8c",
        updated: "yesterday",
      },
      {
        k: "STRIPE_SECRET_KEY",
        masked: "••••••••••••",
        revealedValue: "vlt_stripe_prod_demo_98a7xYz1",
        updated: "yesterday",
      },
      {
        k: "REDIS_URL",
        masked: "••••••••••••",
        revealedValue: "rediss://default:a8c3..@cache-prod.quantiq.internal:6379",
        updated: "1h ago",
        changed: true,
      },
      {
        k: "DATABASE_POOL_SIZE",
        masked: "••••••••••••",
        revealedValue: "20",
        updated: "2m ago",
        changed: true,
      },
    ],
    revisions: [
      {
        id: "v12",
        msg: "Updated DATABASE_POOL_SIZE",
        who: "kofi",
        approvedBy: "andrew",
        when: "2m ago",
        diff: [
          {
            t: "~",
            k: "DATABASE_POOL_SIZE",
            v: "changed (10 → 20)",
            note: "Approved by andrew",
          },
        ],
      },
      {
        id: "v11",
        msg: "Added REDIS_URL",
        who: "andrew",
        when: "1h ago",
        diff: [{ t: "+", k: "REDIS_URL", v: "••••••••••••" }],
      },
      {
        id: "v10",
        msg: "Production configuration saved",
        who: "andrew",
        when: "yesterday",
        diff: [
          { t: "+", k: "STRIPE_SECRET_KEY", v: "••••••••••••" },
          { t: "+", k: "JWT_SECRET", v: "••••••••••••" },
          { t: "-", k: "LEGACY_WEBHOOK_SECRET", v: "removed" },
        ],
      },
    ],
    activity: [
      "Updated DATABASE_POOL_SIZE",
      "Added REDIS_URL",
      "Production configuration saved",
    ],
  },
  staging: {
    dot: "bg-warn",
    badge: "Staging · Direct or Propose",
    currentRev: "v19",
    lastUpdated: "14m ago",
    variables: [
      {
        k: "DATABASE_URL",
        masked: "••••••••••••",
        revealedValue: "postgresql://stg_user:4c2e..@stg-db.quantiq.internal:5432/core",
        updated: "2d ago",
      },
      {
        k: "JWT_SECRET",
        masked: "••••••••••••",
        revealedValue: "vlt_jwt_stg_190f8a4c72e1b309",
        updated: "2d ago",
      },
      {
        k: "STRIPE_SECRET_KEY",
        masked: "••••••••••••",
        revealedValue: "vlt_stripe_stg_demo_01b9kLp4",
        updated: "5h ago",
      },
      {
        k: "REDIS_URL",
        masked: "••••••••••••",
        revealedValue: "redis://stg-cache.quantiq.internal:6379",
        updated: "14m ago",
        changed: true,
      },
    ],
    revisions: [
      {
        id: "v19",
        msg: "Synced REDIS_URL from development",
        who: "kofi",
        when: "14m ago",
        diff: [{ t: "+", k: "REDIS_URL", v: "••••••••••••" }],
      },
      {
        id: "v18",
        msg: "Rotated test Stripe key",
        who: "andrew",
        when: "5h ago",
        diff: [{ t: "~", k: "STRIPE_SECRET_KEY", v: "changed" }],
      },
    ],
    activity: [
      "Synced REDIS_URL from development",
      "Rotated test Stripe key",
      "Staging configuration saved",
    ],
  },
  development: {
    dot: "bg-ink-2",
    badge: "Development · Direct Edit",
    currentRev: "v34",
    lastUpdated: "Just now",
    variables: [
      {
        k: "DATABASE_URL",
        masked: "••••••••••••",
        revealedValue: "postgresql://postgres:postgres@localhost:5432/quantiq_dev",
        updated: "4d ago",
      },
      {
        k: "JWT_SECRET",
        masked: "••••••••••••",
        revealedValue: "dev_local_jwt_secret_key_only",
        updated: "4d ago",
      },
      {
        k: "STRIPE_SECRET_KEY",
        masked: "••••••••••••",
        revealedValue: "vlt_stripe_dev_local_demo_key",
        updated: "1d ago",
      },
      {
        k: "REDIS_URL",
        masked: "••••••••••••",
        revealedValue: "redis://127.0.0.1:6379",
        updated: "Just now",
        changed: true,
      },
    ],
    revisions: [
      {
        id: "v34",
        msg: "Added local REDIS_URL",
        who: "kofi",
        when: "Just now",
        diff: [{ t: "+", k: "REDIS_URL", v: "••••••••••••" }],
      },
      {
        id: "v33",
        msg: "Updated local Stripe test key",
        who: "andrew",
        when: "1d ago",
        diff: [{ t: "~", k: "STRIPE_SECRET_KEY", v: "changed" }],
      },
    ],
    activity: [
      "Added local REDIS_URL (direct edit by kofi)",
      "Updated local Stripe test key",
      "Development configuration saved",
    ],
  },
};

type Collaborator = {
  name: string;
  handle: string;
  role: string;
  devMode: "Direct edit";
  prodMode: "Owner approval" | "Direct edit";
};

export function AppMockup() {
  const [env, setEnv] = useState<EnvName>("production");
  const [activeTab, setActiveTab] = useState<"variables" | "access">(
    "variables"
  );
  const [selectedRevByEnv, setSelectedRevByEnv] = useState<
    Record<EnvName, string>
  >({
    production: "v12",
    staging: "v19",
    development: "v34",
  });
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [rollbackNotice, setRollbackNotice] = useState<string | null>(null);
  const [pendingProposalApproved, setPendingProposalApproved] = useState(false);
  const [kofiProdMode, setKofiProdMode] = useState<
    "Owner approval" | "Direct edit"
  >("Owner approval");

  const currentEnvData = envConfigs[env];
  const selectedRevId = selectedRevByEnv[env];
  const rev =
    currentEnvData.revisions.find((r) => r.id === selectedRevId) ||
    currentEnvData.revisions[0];
  const isCurrent = selectedRevId === currentEnvData.currentRev;

  const filteredVars = currentEnvData.variables.filter((v) =>
    v.k.toLowerCase().includes(search.toLowerCase())
  );

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => ({ ...prev, [`${env}:${key}`]: !prev[`${env}:${key}`] }));
  };

  const handleCopy = (key: string, val: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => {});
    }
    setCopiedKey(`${env}:${key}`);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleRollback = () => {
    if (isCurrent) return;
    const nextNum =
      parseInt(currentEnvData.currentRev.replace("v", ""), 10) + 1;
    setRollbackNotice(
      `Restored ${selectedRevId} → created immutable revision v${nextNum} (history preserved)`
    );
    setSelectedRevByEnv((prev) => ({
      ...prev,
      [env]: currentEnvData.currentRev,
    }));
    setTimeout(() => setRollbackNotice(null), 4000);
  };

  const collaborators: Collaborator[] = [
    {
      name: "Andrew Musili",
      handle: "andrew",
      role: "Owner",
      devMode: "Direct edit",
      prodMode: "Direct edit",
    },
    {
      name: "Kofi Mensah",
      handle: "kofi",
      role: "Collaborator",
      devMode: "Direct edit",
      prodMode: kofiProdMode,
    },
    {
      name: "Amara Okafor",
      handle: "amara",
      role: "Collaborator",
      devMode: "Direct edit",
      prodMode: "Owner approval",
    },
  ];

  return (
    <div
      className="overflow-hidden rounded-lg border border-line bg-bg-2 text-[13px] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]"
      role="region"
      aria-label="Interactive preview of the .vault dashboard showing the quantiq-api project"
    >
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-line" />
            <span className="h-2.5 w-2.5 rounded-full bg-line" />
            <span className="h-2.5 w-2.5 rounded-full bg-line" />
          </div>
          <div className="font-mono text-xs text-ink-2">
            .vault / <span className="text-ink">quantiq-api</span> /{" "}
            <span className="text-accent">{env}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-ink-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2 py-0.5 text-ink">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            AES-256-GCM · KMS Active
          </span>
          <span className="hidden sm:inline">Revision: {currentEnvData.currentRev}</span>
        </div>
      </div>

      <div className="grid md:grid-cols-[195px_1fr_270px]">
        {/* Left Sidebar */}
        <aside className="hidden border-r border-line bg-bg/40 p-3 md:flex md:flex-col md:justify-between">
          <div>
            <div className="mb-3 flex items-center justify-between rounded-md border border-line bg-surface px-2.5 py-2">
              <div className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded bg-accent/15 font-mono text-[11px] font-semibold text-accent">
                  q
                </span>
                <span className="font-mono text-xs font-medium">quantiq-api</span>
              </div>
              <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[10px] text-ink-2">
                3 devs
              </span>
            </div>

            <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-2">
              Environments
            </p>
            <ul className="space-y-0.5">
              {(["development", "staging", "production"] as EnvName[]).map(
                (eName) => {
                  const cfg = envConfigs[eName];
                  const active = env === eName;
                  return (
                    <li key={eName}>
                      <button
                        type="button"
                        onClick={() => {
                          setEnv(eName);
                          setActiveTab("variables");
                        }}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors ${
                          active
                            ? "bg-surface text-ink"
                            : "text-ink-2 hover:bg-surface/50 hover:text-ink"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                          {eName}
                        </span>
                        <span className="text-[10px] text-ink-2">
                          {cfg.currentRev}
                        </span>
                      </button>
                    </li>
                  );
                }
              )}
            </ul>

            <p className="px-2.5 pb-1.5 pt-4 text-[11px] font-medium uppercase tracking-wider text-ink-2">
              Project Views
            </p>
            <ul className="space-y-0.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveTab("variables")}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 transition-colors ${
                    activeTab === "variables"
                      ? "bg-surface text-ink"
                      : "text-ink-2 hover:bg-surface/50 hover:text-ink"
                  }`}
                >
                  <span>Variables & Diff</span>
                  <span className="font-mono text-[10px] text-ink-2">
                    {currentEnvData.variables.length}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveTab("access")}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 transition-colors ${
                    activeTab === "access"
                      ? "bg-surface text-ink"
                      : "text-ink-2 hover:bg-surface/50 hover:text-ink"
                  }`}
                >
                  <span>Team & Approvals</span>
                  <span className="rounded bg-accent/15 px-1.5 py-0.2 font-mono text-[10px] text-accent">
                    {pendingProposalApproved ? "Synced" : "1 pending"}
                  </span>
                </button>
              </li>
            </ul>
          </div>

          <div className="mt-4 rounded-md border border-line bg-bg p-2.5 font-mono text-[11px] text-ink-2">
            <div className="flex items-center justify-between text-ink">
              <span>CLI Sync</span>
              <span className="text-ok">● Ready</span>
            </div>
            <div className="mt-1 truncate text-[10px]">
              $ vault pull {env}
            </div>
          </div>
        </aside>

        {/* Main Center Panel */}
        <div className="min-w-0 p-4">
          {/* Header & Controls */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-ink-2">quantiq-api /</span>
              <h3 className="font-mono text-sm font-semibold text-ink">{env}</h3>
              <span className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] text-accent">
                {isCurrent
                  ? `Revision ${currentEnvData.currentRev}`
                  : `Inspecting ${selectedRevId}`}
              </span>
              <span className="hidden rounded border border-line px-1.5 py-0.5 text-[11px] text-ink-2 sm:inline-block">
                {currentEnvData.badge}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("variables")}
                className={`rounded px-2 py-1 text-xs transition-colors ${
                  activeTab === "variables"
                    ? "bg-surface text-ink"
                    : "text-ink-2 hover:text-ink"
                }`}
              >
                Variables
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("access")}
                className={`rounded px-2 py-1 text-xs transition-colors ${
                  activeTab === "access"
                    ? "bg-surface text-ink"
                    : "text-ink-2 hover:text-ink"
                }`}
              >
                Permissions ({collaborators.length})
              </button>
            </div>
          </div>

          {rollbackNotice && (
            <div className="mb-3 flex items-center justify-between rounded-md border border-ok/40 bg-ok/10 px-3 py-2 font-mono text-xs text-ok">
              <span>✓ {rollbackNotice}</span>
            </div>
          )}

          {/* Pending Approval Banner (Andrew's owner control over collaborator proposals) */}
          {!pendingProposalApproved && env === "production" && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-warn/40 bg-warn/10 px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-warn" />
                <span>
                  <strong className="font-mono text-ink">kofi</strong> proposed{" "}
                  <code className="rounded bg-bg px-1 py-0.5 font-mono text-[11px] text-warn">
                    + OPENAI_API_KEY
                  </code>{" "}
                  to <strong className="font-mono">production</strong> (requires
                  Andrew&apos;s approval)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPendingProposalApproved(true)}
                  className="rounded bg-ok px-2 py-1 font-mono text-[11px] font-medium text-bg transition-opacity hover:opacity-90"
                >
                  Allow & publish v13
                </button>
              </div>
            </div>
          )}

          {pendingProposalApproved && env === "production" && (
            <div className="mb-3 flex items-center justify-between rounded-md border border-ok/40 bg-ok/10 px-3 py-2 font-mono text-xs text-ok">
              <span>
                ✓ Andrew approved Kofi&apos;s proposal — published immutable
                revision v13 (+ OPENAI_API_KEY)
              </span>
              <button
                type="button"
                onClick={() => setPendingProposalApproved(false)}
                className="text-[11px] underline opacity-80 hover:opacity-100"
              >
                Reset demo
              </button>
            </div>
          )}

          {activeTab === "variables" ? (
            <>
              {/* Filter bar */}
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter keys (e.g. DATABASE, REDIS)..."
                  aria-label="Filter environment variables"
                  className="w-full rounded-md border border-line bg-bg px-2.5 py-1.5 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                />
                <span className="shrink-0 font-mono text-[11px] text-ink-2">
                  {filteredVars.length} keys
                </span>
              </div>

              {/* Variables Table */}
              <div className="overflow-hidden rounded-md border border-line bg-bg/50">
                <div className="grid grid-cols-[1.2fr_1.4fr_auto] items-center border-b border-line bg-bg px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-2">
                  <span>Key</span>
                  <span>Value (Encrypted)</span>
                  <span className="text-right">Actions</span>
                </div>
                {filteredVars.map((v, i) => {
                  const isRevealed = !!revealedKeys[`${env}:${v.k}`];
                  const isCopied = copiedKey === `${env}:${v.k}`;
                  return (
                    <div
                      key={v.k}
                      className={`grid grid-cols-[1.2fr_1.4fr_auto] items-center gap-2 px-3 py-2 ${
                        i > 0 ? "border-t border-line" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="truncate font-mono text-xs text-ink">
                          {v.k}
                        </span>
                        {v.changed && (
                          <span className="rounded bg-ok/15 px-1.5 py-0.5 font-mono text-[10px] text-ok">
                            updated
                          </span>
                        )}
                      </div>

                      <div className="truncate font-mono text-xs text-ink-2">
                        {isRevealed ? (
                          <span className="text-ink">{v.revealedValue}</span>
                        ) : (
                          <span>{v.masked}</span>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => toggleReveal(v.k)}
                          className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-ink-2 transition-colors hover:border-ink-2 hover:text-ink"
                          title={isRevealed ? "Mask secret" : "Reveal secret"}
                        >
                          {isRevealed ? "Hide" : "Reveal"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(v.k, v.revealedValue)}
                          className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-ink-2 transition-colors hover:border-ink-2 hover:text-ink"
                          title="Copy value"
                        >
                          {isCopied ? "Copied" : "Copy"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Diff for selected revision */}
              <div className="mt-3 rounded-md border border-line bg-bg">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-1.5 font-mono text-[11px] text-ink-2">
                  <span>
                    <strong className="text-accent">{rev.id}</strong> · {rev.msg}
                  </span>
                  <span>
                    by <strong className="text-ink">{rev.who}</strong>
                    {rev.approvedBy ? (
                      <>
                        {" "}
                        · allowed by{" "}
                        <strong className="text-ok">{rev.approvedBy}</strong>
                      </>
                    ) : null}
                  </span>
                </div>
                <div className="py-1 font-mono text-xs">
                  {rev.diff.map((d, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between px-3 py-1 ${
                        d.t === "+"
                          ? "bg-ok/10 text-ok"
                          : d.t === "~"
                          ? "bg-warn/10 text-warn"
                          : "bg-bad/10 text-bad"
                      }`}
                    >
                      <span>
                        {d.t} {d.k}: {d.v}
                      </span>
                      {d.note && (
                        <span className="text-[10px] opacity-80">{d.note}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Latest activity */}
              <div className="mt-3">
                <p className="pb-1.5 text-xs text-ink-2">Latest activity</p>
                <ul className="space-y-1 font-mono text-xs">
                  {currentEnvData.activity.map((a) => (
                    <li key={a} className="flex items-center gap-2 text-ink-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                      <span className="text-ink">{a}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            /* Team & Approvals Interactive Matrix */
            <div className="space-y-3">
              <div className="rounded-md border border-line bg-bg p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-medium text-ink">
                      Project Access & Approval Rules
                    </h4>
                    <p className="mt-0.5 text-xs text-ink-2">
                      Andrew (Owner) controls whether each collaborator can edit
                      directly or requires approval before changes go live.
                    </p>
                  </div>
                  <span className="rounded border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[10px] text-accent">
                    Owner Controls
                  </span>
                </div>

                <div className="mt-3 overflow-hidden rounded border border-line">
                  <div className="grid grid-cols-[1.2fr_1fr_1.3fr] border-b border-line bg-surface px-3 py-1.5 font-mono text-[10px] uppercase text-ink-2">
                    <span>Member</span>
                    <span>Development</span>
                    <span>Production Rule</span>
                  </div>
                  {collaborators.map((c, idx) => (
                    <div
                      key={c.handle}
                      className={`grid grid-cols-[1.2fr_1fr_1.3fr] items-center gap-2 px-3 py-2 text-xs ${
                        idx > 0 ? "border-t border-line" : ""
                      }`}
                    >
                      <div>
                        <span className="font-medium text-ink">{c.name}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-ink-2">
                          ({c.role})
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-ok">
                        {c.devMode}
                      </span>
                      <div>
                        {c.handle === "kofi" ? (
                          <button
                            type="button"
                            onClick={() =>
                              setKofiProdMode((m) =>
                                m === "Owner approval"
                                  ? "Direct edit"
                                  : "Owner approval"
                              )
                            }
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                              kofiProdMode === "Owner approval"
                                ? "border-warn/40 bg-warn/10 text-warn"
                                : "border-ok/40 bg-ok/10 text-ok"
                            }`}
                            title="Click to toggle Kofi's production permission"
                          >
                            {kofiProdMode === "Owner approval"
                              ? "Requires Andrew's approval ↻"
                              : "Direct edit (no approval) ↻"}
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-ink-2">
                            {c.prodMode}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-2 font-mono text-[11px] text-ink-2">
                  Tip: Click Kofi&apos;s production rule above to toggle between{" "}
                  <span className="text-warn">Requires Andrew&apos;s approval</span>{" "}
                  and <span className="text-ok">Direct edit</span>.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Version History Panel */}
        <aside className="border-t border-line bg-bg/30 p-3 md:border-l md:border-t-0">
          <div className="flex items-center justify-between px-1 pb-2">
            <p className="text-xs font-medium text-ink-2">Version history</p>
            <span className="font-mono text-[10px] text-ink-2">Immutable</span>
          </div>
          <ul className="space-y-1">
            {currentEnvData.revisions.map((r, index) => {
              const isSelected = selectedRevId === r.id;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRevByEnv((prev) => ({ ...prev, [env]: r.id }))
                    }
                    aria-pressed={isSelected}
                    className={`w-full rounded-md border px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? "border-accent/40 bg-surface"
                        : "border-transparent hover:bg-surface/60"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-mono text-xs text-accent">
                        {r.id}
                        {index === 0 && (
                          <span className="rounded bg-accent/15 px-1 py-0.2 text-[10px] text-accent">
                            Latest
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-ink-2">{r.when}</span>
                    </span>
                    <span className="mt-1 block truncate text-xs text-ink">
                      {r.msg}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] text-ink-2">
                      by {r.who}
                      {r.approvedBy ? ` · approved by ${r.approvedBy}` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-3 border-t border-line pt-3">
            <button
              type="button"
              disabled={isCurrent}
              onClick={handleRollback}
              className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink transition-colors enabled:border-accent enabled:text-accent enabled:hover:bg-accent enabled:hover:text-bg disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isCurrent
                ? `At latest (${currentEnvData.currentRev})`
                : `Roll back to ${selectedRevId} → mint new rev`}
            </button>
            <p className="mt-2 px-1 text-[11px] leading-relaxed text-ink-2">
              Rollbacks never delete history. Rolling back creates a new
              revision from the selected snapshot.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

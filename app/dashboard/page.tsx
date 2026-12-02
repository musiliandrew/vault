"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { vaultFetch } from "../lib/api";

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await vaultFetch("/dashboard/");
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const onActorChange = () => loadDashboard();
    window.addEventListener("vault-actor-changed", onActorChange);
    return () =>
      window.removeEventListener("vault-actor-changed", onActorChange);
  }, []);

  const handleQuickApprove = async (
    projectSlug: string,
    proposalId: string,
    decision: "APPROVE" | "REJECT"
  ) => {
    setReviewingId(proposalId);
    try {
      const res = await vaultFetch(
        `/projects/${projectSlug}/proposals/${proposalId}/review/`,
        {
          method: "POST",
          body: JSON.stringify({ decision }),
        }
      );
      setBannerMsg(res.message);
      await loadDashboard();
    } catch (err: any) {
      setBannerMsg(err.message);
    } finally {
      setReviewingId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded bg-surface" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  const actorName = data?.actor?.name || data?.actor?.handle || "Developer";
  const actorHandle = data?.actor?.handle || "";
  const isWorkspaceOwner = data?.workspace?.is_owner !== false;
  const stats = data?.stats || {
    total_projects: 0,
    total_environments: 0,
    total_revisions: 0,
    pending_approvals: 0,
  };
  const projects = data?.projects || [];
  const pendingProposals = data?.pending_proposals || [];
  const recentActivity = data?.recent_activity || [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {getTimeGreeting()}, {actorName.split(" ")[0]}.
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Here&apos;s what&apos;s happening across your projects in{" "}
            <span className="font-mono text-ink">
              {data?.workspace?.name || "your workspace"}
            </span>
            .
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/projects/new"
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-bg transition-colors hover:bg-accent-hover"
          >
            + New project
          </Link>
        </div>
      </div>

      {bannerMsg && (
        <div className="flex items-center justify-between rounded-md border border-ok/40 bg-ok/10 px-4 py-2.5 font-mono text-xs text-ok">
          <span>✓ {bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">Total projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {stats.total_projects}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">Total environments</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {stats.total_environments}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">
            Configuration revisions
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-accent">
            {stats.total_revisions}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-bg-2 p-4">
          <p className="font-mono text-xs text-ink-2">
            Pending collaborator approvals
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold ${
              stats.pending_approvals > 0 ? "text-warn" : "text-ok"
            }`}
          >
            {stats.pending_approvals}
          </p>
        </div>
      </div>

      {/* Pending Collaborator Proposals Queue */}
      {pendingProposals.length > 0 && (
        <section className="rounded-lg border border-warn/40 bg-warn/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-warn" />
              <h2 className="text-sm font-semibold text-ink">
                Pending Collaborator Changes Awaiting Owner Approval (
                {pendingProposals.length})
              </h2>
            </div>
            <span className="font-mono text-xs text-ink-2">
              Signed in as @{actorHandle}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {pendingProposals.map((cp: any) => (
              <div
                key={cp.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-line bg-bg p-3.5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className="font-semibold text-ink">
                      {cp.project_slug} / {cp.environment_slug}
                    </span>
                    <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] text-ink-2">
                      base {cp.base_revision}
                    </span>
                    <span className="text-warn">
                      proposed by @{cp.author_handle}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-ink">{cp.commit_message}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {cp.diff_summary?.map((d: any, idx: number) => (
                      <span
                        key={idx}
                        className={`rounded px-1.5 py-0.5 ${
                          d.action === "+"
                            ? "bg-ok/15 text-ok"
                            : d.action === "~"
                            ? "bg-warn/15 text-warn"
                            : "bg-bad/15 text-bad"
                        }`}
                      >
                        {d.action} {d.key}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isWorkspaceOwner ? (
                    <>
                      <button
                        type="button"
                        disabled={reviewingId === cp.id}
                        onClick={() =>
                          handleQuickApprove(cp.project_slug, cp.id, "APPROVE")
                        }
                        className="rounded-md bg-ok px-3 py-1.5 font-mono text-xs font-medium text-bg hover:opacity-90 disabled:opacity-50"
                      >
                        {reviewingId === cp.id
                          ? "Publishing..."
                          : "Allow & Publish Revision"}
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId === cp.id}
                        onClick={() =>
                          handleQuickApprove(cp.project_slug, cp.id, "REJECT")
                        }
                        className="rounded-md border border-bad/40 px-3 py-1.5 font-mono text-xs text-bad hover:bg-bad/10"
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <span className="rounded border border-warn/40 bg-warn/10 px-2.5 py-1 font-mono text-xs text-warn">
                      Waiting for Project Owner to allow
                    </span>
                  )}
                  <Link
                    href={`/dashboard/projects/${cp.project_slug}/environments/${cp.environment_slug}`}
                    className="rounded-md border border-line px-3 py-1.5 font-mono text-xs text-ink-2 hover:text-ink"
                  >
                    Inspect →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects Section & Recent Activity */}
      <div className="grid gap-8 lg:grid-cols-[1.65fr_1fr]">
        {/* Projects List */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Projects</h2>
            <Link
              href="/dashboard/projects"
              className="font-mono text-xs text-accent hover:underline"
            >
              View all ({projects.length}) →
            </Link>
          </div>

          {projects.length === 0 ? (
            <div className="mt-4 rounded-lg border border-line bg-bg-2 p-8 text-center">
              <p className="font-medium text-ink">No projects yet</p>
              <p className="mt-1 text-sm text-ink-2">
                Create your first project to start versioning environment
                variables.
              </p>
              <Link
                href="/dashboard/projects/new"
                className="mt-4 inline-block rounded-md bg-accent px-4 py-2 text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
              >
                + Create first project
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {projects.map((p: any) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-line bg-bg-2 p-5 transition-colors hover:border-ink-2/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href={`/dashboard/projects/${p.slug}`}
                          className="font-mono text-base font-semibold text-ink hover:text-accent"
                        >
                          {p.name}
                        </Link>
                        <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-accent">
                          {p.latest_revision}
                        </span>
                        <span className="rounded border border-line bg-bg px-2 py-0.5 font-mono text-[11px] text-ink">
                          {p.total_variable_count ??
                            (p.environments || []).reduce(
                              (sum: number, e: any) =>
                                sum + (e.variable_count || 0),
                              0
                            )}{" "}
                          vars
                        </span>
                        {p.folder_count > 0 && (
                          <span className="rounded bg-bg px-2 py-0.5 font-mono text-[11px] text-ink-2">
                            {p.folder_count}{" "}
                            {p.folder_count === 1 ? "folder" : "folders"}
                          </span>
                        )}
                        <span className="rounded bg-bg px-2 py-0.5 font-mono text-[11px] text-ink-2">
                          {p.member_count}{" "}
                          {p.member_count === 1 ? "member" : "members"}
                        </span>
                        {p.pending_proposals_count > 0 && (
                          <span className="rounded bg-warn/15 px-2 py-0.5 font-mono text-[11px] text-warn">
                            {p.pending_proposals_count} pending approval
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm text-ink-2">
                        {p.description || "No description provided."}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/projects/${p.slug}/members`}
                        className="rounded border border-line bg-bg px-2.5 py-1 font-mono text-xs text-ink-2 hover:border-ink-2 hover:text-ink"
                      >
                        Share / Access
                      </Link>
                      <Link
                        href={`/dashboard/projects/${p.slug}`}
                        className="rounded border border-line bg-surface px-2.5 py-1 font-mono text-xs text-ink hover:border-accent"
                      >
                        Open →
                      </Link>
                    </div>
                  </div>

                  {/* Quick Environment Pills */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
                    {p.environments?.map((e: any) => (
                      <Link
                        key={e.id}
                        href={`/dashboard/projects/${p.slug}/environments/${e.slug}`}
                        className="flex items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1 font-mono text-xs transition-colors hover:border-accent"
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            e.env_type === "PRODUCTION"
                              ? "bg-ok"
                              : e.env_type === "STAGING"
                              ? "bg-warn"
                              : "bg-ink-2"
                          }`}
                        />
                        <span className="text-ink">{e.slug}</span>
                        <span className="text-accent">{e.current_revision}</span>
                        <span className="text-[10px] text-ink-2">
                          ({e.variable_count} keys)
                        </span>
                      </Link>
                    ))}
                    {p.folders?.map((f: any) => (
                      <Link
                        key={f.id}
                        href={`/dashboard/projects/${p.slug}/environments/${f.env_slug}`}
                        className="flex items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1 font-mono text-xs transition-colors hover:border-accent"
                      >
                        <svg
                          className="h-3.5 w-3.5 shrink-0 text-accent"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path d="M2 5.5A1.5 1.5 0 0 1 3.5 4h3.62a1.5 1.5 0 0 1 1.06.44l1.38 1.38c.19.19.44.3.71.3h6.23A1.5 1.5 0 0 1 18 7.62v6.88A1.5 1.5 0 0 1 16.5 16h-13A1.5 1.5 0 0 1 2 14.5v-9Z" />
                        </svg>
                        <span className="text-ink">{f.path}</span>
                        <span className="text-accent">{f.current_revision}</span>
                        <span className="text-[10px] text-ink-2">
                          ({f.variable_count} keys)
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Activity Stream */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">
              Recent activity
            </h2>
            <Link
              href="/dashboard/security"
              className="font-mono text-xs text-accent hover:underline"
            >
              Full audit log →
            </Link>
          </div>

          <div className="mt-4 rounded-lg border border-line bg-bg-2 p-4">
            {recentActivity.length === 0 ? (
              <p className="py-4 text-center font-mono text-xs text-ink-2">
                No recent activity in your workspace yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {recentActivity.map((ev: any) => (
                  <li key={ev.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="rounded bg-surface px-1.5 py-0.5 text-accent">
                        {ev.event_type}
                      </span>
                      <span className="text-ink-2">
                        {new Date(ev.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-ink">{ev.summary}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-2">
                      by {ev.actor_label}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

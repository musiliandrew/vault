"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { vaultFetch } from "../../../../lib/api";

export default function ProjectMembersPermissionsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const [data, setData] = useState<any>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState("DEVELOPER");
  const [devWriteMode, setDevWriteMode] = useState("DIRECT_EDIT");
  const [prodWriteMode, setProdWriteMode] = useState("PROPOSE_ONLY");
  const [notice, setNotice] = useState<{
    type: "ok" | "bad";
    text: string;
  } | null>(null);

  const loadData = async () => {
    const res = await vaultFetch(`/projects/${projectId}/`);
    setData(res);
  };

  useEffect(() => {
    loadData();
    const onActorChange = () => loadData();
    window.addEventListener("vault-actor-changed", onActorChange);
    return () =>
      window.removeEventListener("vault-actor-changed", onActorChange);
  }, [projectId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await vaultFetch(`/projects/${projectId}/members/`, {
        method: "POST",
        body: JSON.stringify({
          email: inviteEmail,
          name: inviteName,
          role: inviteRole,
          dev_write_mode: devWriteMode,
          prod_write_mode: prodWriteMode,
        }),
      });
      setNotice({ type: "ok", text: res.message });
      setInviteEmail("");
      setInviteName("");
      await loadData();
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleUpdateEnvRule = async (
    memberId: string,
    envSlug: string,
    field: "read_access" | "write_mode",
    value: string
  ) => {
    setNotice(null);
    try {
      await vaultFetch(`/projects/${projectId}/members/`, {
        method: "PATCH",
        body: JSON.stringify({
          member_id: memberId,
          environment_slug: envSlug,
          [field]: value,
        }),
      });
      setNotice({
        type: "ok",
        text: `Updated ${envSlug} permission rule (${field} = ${value}).`,
      });
      await loadData();
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleRevoke = async (memberId: string, handle: string) => {
    if (!window.confirm(`Revoke @${handle}'s access to ${projectId}?`)) return;
    try {
      await vaultFetch(
        `/projects/${projectId}/members/?member_id=${memberId}`,
        { method: "DELETE" }
      );
      setNotice({
        type: "ok",
        text: `Revoked @${handle}'s access to ${projectId}.`,
      });
      await loadData();
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  if (!data) {
    return <div className="h-64 animate-pulse rounded-lg bg-surface" />;
  }

  const { project, environments, members, actor } = data;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs text-ink-2">
            <Link
              href={`/dashboard/projects/${project.slug}`}
              className="hover:text-ink"
            >
              {project.slug}
            </Link>
            <span>/</span>
            <span className="text-accent">members & approval rules</span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            Team Access & Approval Rules
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-ink-2">
            When you invite a collaborator to{" "}
            <strong className="font-mono text-ink">{project.slug}</strong>, you
            decide per environment whether they can edit variables{" "}
            <strong className="text-ok">directly (no approval needed)</strong>{" "}
            or whether their changes{" "}
            <strong className="text-warn">
              require your approval before publishing a new revision
            </strong>
            .
          </p>
        </div>

        <Link
          href={`/dashboard/projects/${project.slug}`}
          className="rounded-md border border-line bg-surface px-3.5 py-1.5 font-mono text-xs text-ink hover:border-accent"
        >
          ← Back to project
        </Link>
      </div>

      {notice && (
        <div
          className={`rounded-md border px-4 py-2.5 font-mono text-xs ${
            notice.type === "ok"
              ? "border-ok/40 bg-ok/10 text-ok"
              : "border-bad/40 bg-bad/10 text-bad"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Invite Collaborator Form */}
      <form
        onSubmit={handleInvite}
        className="space-y-4 rounded-lg border border-line bg-bg-2 p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            Invite a Collaborator to {project.slug}
          </h2>
          <span className="font-mono text-xs text-ink-2">
            Active user: @{actor.handle}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs text-ink-2">
              Email or handle *
            </label>
            <input
              type="text"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="mt-1.5 w-full rounded border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-ink-2">Display Name</label>
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g. Sarah Kim"
              className="mt-1.5 w-full rounded border border-line bg-bg px-3 py-2 text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-ink-2">Project Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="mt-1.5 w-full rounded border border-line bg-bg px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
            >
              <option value="DEVELOPER">Developer (Granular Env Rules)</option>
              <option value="ADMIN">Admin (Full Write & Approve)</option>
              <option value="VIEWER">Viewer (Metadata & History Only)</option>
            </select>
          </div>
        </div>

        {inviteRole === "DEVELOPER" && (
          <div className="grid gap-4 rounded-md border border-line bg-bg p-4 sm:grid-cols-2">
            <div>
              <label className="block font-mono text-xs text-ink-2">
                Development & Staging Write Mode
              </label>
              <select
                value={devWriteMode}
                onChange={(e) => setDevWriteMode(e.target.value)}
                className="mt-1.5 w-full rounded border border-line bg-bg-2 px-3 py-1.5 font-mono text-xs text-ink"
              >
                <option value="DIRECT_EDIT">
                  Direct Edit (can change with NO owner approval)
                </option>
                <option value="PROPOSE_ONLY">
                  Propose Changes (Owner must allow first)
                </option>
                <option value="NONE">Read / Pull Only</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-xs text-ink-2">
                Production Write Mode
              </label>
              <select
                value={prodWriteMode}
                onChange={(e) => setProdWriteMode(e.target.value)}
                className="mt-1.5 w-full rounded border border-line bg-bg-2 px-3 py-1.5 font-mono text-xs text-ink"
              >
                <option value="PROPOSE_ONLY">
                  Propose Changes (Owner must allow before live)
                </option>
                <option value="DIRECT_EDIT">
                  Direct Edit (can change with NO owner approval)
                </option>
                <option value="NONE">Read / Pull Only</option>
              </select>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-md bg-accent px-4 py-2 text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
          >
            + Add collaborator & apply rules
          </button>
        </div>
      </form>

      {/* Per-Environment Permission Matrix */}
      <div className="overflow-hidden rounded-lg border border-line bg-bg-2">
        <div className="border-b border-line bg-bg px-5 py-3.5">
          <h2 className="text-sm font-semibold">
            Collaborator Permission Matrix ({members.length} members)
          </h2>
          <p className="mt-0.5 text-xs text-ink-2">
            Toggle any collaborator&apos;s environment rule between{" "}
            <span className="font-mono text-ok">Direct Edit</span>,{" "}
            <span className="font-mono text-warn">
              Owner Approval Required
            </span>
            , and <span className="font-mono">Read Only</span>.
          </p>
        </div>

        <div className="divide-y divide-line">
          {members.map((m: any) => {
            const isOwner = m.role === "OWNER";
            return (
              <div key={m.member_id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-accent/15 font-mono text-xs font-semibold text-accent">
                      {m.user.handle[0]?.toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink">
                          {m.user.name}
                        </span>
                        <span className="font-mono text-xs text-ink-2">
                          @{m.user.handle}
                        </span>
                        <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-accent">
                          {m.role}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-ink-2">
                        {m.user.email}
                      </p>
                    </div>
                  </div>

                  {!isOwner && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(m.member_id, m.user.handle)}
                      className="rounded border border-bad/40 px-2.5 py-1 font-mono text-xs text-bad hover:bg-bad/10"
                    >
                      Revoke access
                    </button>
                  )}
                </div>

                {/* Environment cards for this member */}
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {environments.map((e: any) => {
                    const perm = m.permissions?.[e.slug] || {
                      read_access: "READ_AND_PULL",
                      write_mode: "PROPOSE_ONLY",
                    };
                    return (
                      <div
                        key={e.slug}
                        className="rounded-md border border-line bg-bg p-3 font-mono text-xs"
                      >
                        <div className="flex items-center justify-between border-b border-line pb-2">
                          <span className="font-semibold text-ink">
                            {e.slug}
                          </span>
                          <span
                            className={`h-2 w-2 rounded-full ${
                              perm.write_mode === "DIRECT_EDIT"
                                ? "bg-ok"
                                : perm.write_mode === "PROPOSE_ONLY"
                                ? "bg-warn"
                                : "bg-ink-2"
                            }`}
                          />
                        </div>

                        {isOwner ? (
                          <p className="mt-2 text-[11px] text-ok">
                            Owner · Full read, direct edit & approval authority
                          </p>
                        ) : (
                          <div className="mt-2.5 space-y-2">
                            <div>
                              <label className="block text-[10px] text-ink-2">
                                Read level
                              </label>
                              <select
                                value={perm.read_access}
                                onChange={(ev) =>
                                  handleUpdateEnvRule(
                                    m.member_id,
                                    e.slug,
                                    "read_access",
                                    ev.target.value
                                  )
                                }
                                className="mt-1 w-full rounded border border-line bg-bg-2 px-2 py-1 text-[11px] text-ink"
                              >
                                <option value="READ_AND_PULL">
                                  Read & Pull Secrets
                                </option>
                                <option value="METADATA_ONLY">
                                  Metadata Only (Keys & Diffs)
                                </option>
                                <option value="NONE">No Access</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-ink-2">
                                Write & Approval Rule
                              </label>
                              <select
                                value={perm.write_mode}
                                onChange={(ev) =>
                                  handleUpdateEnvRule(
                                    m.member_id,
                                    e.slug,
                                    "write_mode",
                                    ev.target.value
                                  )
                                }
                                className="mt-1 w-full rounded border border-line bg-bg-2 px-2 py-1 text-[11px] text-ink"
                              >
                                <option value="DIRECT_EDIT">
                                  Direct Edit (No Approval)
                                </option>
                                <option value="PROPOSE_ONLY">
                                  Propose (Owner Allows)
                                </option>
                                <option value="NONE">Read Only</option>
                              </select>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

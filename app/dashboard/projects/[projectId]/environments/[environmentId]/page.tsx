"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { vaultFetch } from "../../../../../lib/api";

function parseDotEnvText(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed
      .slice(0, eqIdx)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) out[key] = val;
  }
  return out;
}

export default function EnvironmentWorkspacePage({
  params,
}: {
  params: Promise<{ projectId: string; environmentId: string }>;
}) {
  const { projectId, environmentId } = use(params);
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"table" | "code">("table");
  const [search, setSearch] = useState("");
  const [revealedMap, setRevealedMap] = useState<Record<string, string>>({});
  const [draftMap, setDraftMap] = useState<Record<string, string> | null>(null);
  const [codeText, setCodeText] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newVal, setNewVal] = useState("");
  const [commitMessage, setCommitMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: "ok" | "warn" | "bad";
    text: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Folder action modals
  const [subCreateOpen, setSubCreateOpen] = useState(false);
  const [subName, setSubName] = useState("");
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameVal, setRenameVal] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [folderBusy, setFolderBusy] = useState(false);
  const [folderErr, setFolderErr] = useState<string | null>(null);

  const loadEnvironment = async () => {
    setLoading(true);
    try {
      const res = await vaultFetch(
        `/projects/${projectId}/environments/${environmentId}/`
      );
      setData(res);
      setDraftMap(null);
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEnvironment();
    const onActorChange = () => loadEnvironment();
    window.addEventListener("vault-actor-changed", onActorChange);
    return () =>
      window.removeEventListener("vault-actor-changed", onActorChange);
  }, [projectId, environmentId]);

  const ensureDecryptedDraft = async (): Promise<Record<string, string>> => {
    if (draftMap) return draftMap;
    const res = await vaultFetch<{ variables: Record<string, string> }>(
      `/projects/${projectId}/environments/${environmentId}/reveal/`,
      {
        method: "POST",
        body: JSON.stringify({}),
      }
    );
    setRevealedMap(res.variables);
    setDraftMap(res.variables);
    const formatted = Object.entries(res.variables)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n");
    setCodeText(formatted);
    return res.variables;
  };

  const handleRevealSingle = async (key: string) => {
    if (revealedMap[key] !== undefined) {
      const copy = { ...revealedMap };
      delete copy[key];
      setRevealedMap(copy);
      return;
    }
    try {
      const res = await vaultFetch<{ key: string; value: string }>(
        `/projects/${projectId}/environments/${environmentId}/reveal/`,
        {
          method: "POST",
          body: JSON.stringify({ key }),
        }
      );
      setRevealedMap((prev) => ({ ...prev, [key]: res.value }));
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleCopySingle = async (key: string) => {
    try {
      let val = revealedMap[key];
      if (val === undefined) {
        const res = await vaultFetch<{ key: string; value: string }>(
          `/projects/${projectId}/environments/${environmentId}/reveal/`,
          {
            method: "POST",
            body: JSON.stringify({ key }),
          }
        );
        val = res.value;
      }
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleAddVariable = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = newKey
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");
    if (!cleanKey) return;
    try {
      const base = await ensureDecryptedDraft();
      const updated = { ...base, [cleanKey]: newVal };
      setDraftMap(updated);
      setRevealedMap((prev) => ({ ...prev, [cleanKey]: newVal }));
      setCodeText(
        Object.entries(updated)
          .map(([k, v]) => `${k}=${v}`)
          .join("\n")
      );
      if (!commitMessage) {
        setCommitMessage(
          base[cleanKey] !== undefined
            ? `Updated ${cleanKey}`
            : `Added ${cleanKey}`
        );
      }
      setNewKey("");
      setNewVal("");
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleDeleteKey = async (key: string) => {
    try {
      const base = await ensureDecryptedDraft();
      const updated = { ...base };
      delete updated[key];
      setDraftMap(updated);
      setCodeText(
        Object.entries(updated)
          .map(([k, v]) => `${k}=${v}`)
          .join("\n")
      );
      if (!commitMessage) setCommitMessage(`Removed ${key}`);
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleSwitchToCodeEditor = async () => {
    try {
      await ensureDecryptedDraft();
      setMode("code");
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleExportEnv = async () => {
    try {
      const map = await ensureDecryptedDraft();
      const content = Object.entries(map)
        .map(([k, v]) => `${k}=${v}`)
        .join("\n");
      const blob = new Blob([content + "\n"], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const downloadName = data?.folder ? ".env" : `.env.${environmentId}`;
      a.download = downloadName;
      a.click();
      URL.revokeObjectURL(url);
      setNotice({
        type: "ok",
        text: `Exported ${downloadName} (${Object.keys(map).length} variables) — export audited.`,
      });
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleSaveOrPropose = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const payloadVars =
        mode === "code" ? parseDotEnvText(codeText) : draftMap || {};
      const res = await vaultFetch(
        `/projects/${projectId}/environments/${environmentId}/`,
        {
          method: "POST",
          body: JSON.stringify({
            variables: payloadVars,
            commit_message:
              commitMessage.trim() ||
              `Updated ${environmentId} environment configuration`,
          }),
        }
      );
      setNotice({
        type: res.mode === "PROPOSAL_CREATED" ? "warn" : "ok",
        text: res.message,
      });
      setCommitMessage("");
      setDraftMap(null);
      setMode("table");
      await loadEnvironment();
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleReviewProposal = async (
    proposalId: string,
    decision: "APPROVE" | "REJECT"
  ) => {
    try {
      const res = await vaultFetch(
        `/projects/${projectId}/proposals/${proposalId}/review/`,
        {
          method: "POST",
          body: JSON.stringify({ decision }),
        }
      );
      setNotice({
        type: decision === "APPROVE" ? "ok" : "warn",
        text: res.message,
      });
      await loadEnvironment();
    } catch (err: any) {
      setNotice({ type: "bad", text: err.message });
    }
  };

  const handleCreateSubfolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.folder || !subName.trim()) return;
    setFolderBusy(true);
    setFolderErr(null);
    try {
      await vaultFetch(`/projects/${projectId}/folders/`, {
        method: "POST",
        body: JSON.stringify({
          name: subName.trim(),
          parent_id: data.folder.id,
        }),
      });
      setSubCreateOpen(false);
      setSubName("");
      await loadEnvironment();
    } catch (err: any) {
      setFolderErr(err.message || "Failed to create folder");
    } finally {
      setFolderBusy(false);
    }
  };

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.folder || !renameVal.trim()) return;
    setFolderBusy(true);
    setFolderErr(null);
    try {
      await vaultFetch(`/projects/${projectId}/folders/${data.folder.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ name: renameVal.trim() }),
      });
      setRenameOpen(false);
      await loadEnvironment();
    } catch (err: any) {
      setFolderErr(err.message || "Failed to rename folder");
    } finally {
      setFolderBusy(false);
    }
  };

  const handleDeleteFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.folder || deleteConfirm.trim() !== data.folder.name) return;
    setFolderBusy(true);
    setFolderErr(null);
    try {
      const crumbs = data.folder.breadcrumbs || [];
      const parentCrumb =
        crumbs.length >= 2 ? crumbs[crumbs.length - 2] : null;
      await vaultFetch(`/projects/${projectId}/folders/${data.folder.id}/`, {
        method: "DELETE",
      });
      if (parentCrumb?.env_slug) {
        router.push(
          `/dashboard/projects/${projectId}/environments/${parentCrumb.env_slug}`
        );
      } else {
        router.push(`/dashboard/projects/${projectId}`);
      }
    } catch (err: any) {
      setFolderErr(err.message || "Failed to delete folder");
      setFolderBusy(false);
    }
  };

  if (loading && !data) {
    return <div className="h-72 animate-pulse rounded-lg bg-surface" />;
  }

  if (!data?.environment) {
    return (
      <div className="rounded-lg border border-line bg-bg-2 p-8 text-center">
        <p className="text-ink">Environment not accessible.</p>
      </div>
    );
  }

  const {
    actor,
    effective_permission,
    project,
    environment,
    folder,
    can_manage_folders = false,
    variables,
    revisions,
    proposals,
  } = data;

  const isDirectEdit = effective_permission?.write_mode === "DIRECT_EDIT";
  const isProposeOnly = effective_permission?.write_mode === "PROPOSE_ONLY";
  const isOwnerOrAdmin = ["OWNER", "ADMIN"].includes(
    effective_permission?.role
  );

  // Merge active variables with any unsaved local draft
  const displayRows: {
    key: string;
    isDraftNew?: boolean;
    updated_at?: string;
    updated_by_handle?: string;
    kek_version?: string;
  }[] = draftMap
    ? Object.keys(draftMap)
        .sort()
        .map((k) => {
          const existing = (variables || []).find((v: any) => v.key === k);
          return {
            key: k,
            isDraftNew: !existing,
            updated_at: existing?.updated_at,
            updated_by_handle: existing?.updated_by_handle || actor.handle,
            kek_version: existing?.kek_version || "kms-kek-v1",
          };
        })
    : variables || [];

  const filteredRows = displayRows.filter((r) =>
    r.key.toLowerCase().includes(search.toLowerCase())
  );
  const pendingProposals = (proposals || []).filter(
    (p: any) => p.status === "PENDING"
  );
  const hasUnsavedChanges = draftMap !== null || mode === "code";

  return (
    <div className="space-y-6">
      {/* Environment Header (Section 9) */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-ink-2">
            <Link href="/dashboard/projects" className="hover:text-ink">
              Projects
            </Link>
            <span>/</span>
            <Link
              href={`/dashboard/projects/${project.slug}`}
              className="text-ink hover:text-accent"
            >
              {project.slug}
            </Link>
            {folder ? (
              (folder.breadcrumbs || []).map((c: any, idx: number, arr: any[]) => (
                <span key={c.id} className="inline-flex items-center gap-2">
                  <span>/</span>
                  {idx === arr.length - 1 || !c.env_slug ? (
                    <span className="text-accent">{c.name}</span>
                  ) : (
                    <Link
                      href={`/dashboard/projects/${project.slug}/environments/${c.env_slug}`}
                      className="text-ink hover:text-accent"
                    >
                      {c.name}
                    </Link>
                  )}
                </span>
              ))
            ) : (
              <>
                <span>/</span>
                <span className="text-accent">{environment.slug}</span>
              </>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-semibold text-ink">
              {folder ? folder.name : `${project.slug} / ${environment.slug}`}
            </h1>
            {folder && (
              <span className="rounded bg-surface px-2 py-0.5 font-mono text-xs text-ink-2">
                .env
              </span>
            )}
            <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-accent">
              Revision {environment.current_revision}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-mono text-xs ${
                isDirectEdit
                  ? "bg-ok/15 text-ok"
                  : isProposeOnly
                  ? "bg-warn/15 text-warn"
                  : "bg-surface text-ink-2"
              }`}
            >
              {isDirectEdit
                ? `Direct Edit (@${actor.handle})`
                : isProposeOnly
                ? `Requires Owner Approval (@${actor.handle})`
                : `Metadata Only (@${actor.handle})`}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-2">{environment.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              mode === "table" ? handleSwitchToCodeEditor() : setMode("table")
            }
            className="rounded-md border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink hover:border-accent"
          >
            {mode === "table" ? "{ } .env Code Editor" : "Table View"}
          </button>
          <button
            type="button"
            onClick={handleExportEnv}
            className="rounded-md border border-line bg-bg-2 px-3 py-1.5 font-mono text-xs text-ink-2 hover:text-ink"
          >
            Export .env
          </button>
          <Link
            href={`/dashboard/projects/${project.slug}/environments/${environment.slug}/history`}
            className="rounded-md border border-line bg-bg-2 px-3 py-1.5 font-mono text-xs text-ink hover:border-accent"
          >
            History & Rollback ({revisions?.length || 0})
          </Link>
          {folder && can_manage_folders ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setSubName("");
                  setFolderErr(null);
                  setSubCreateOpen(true);
                }}
                className="rounded-md bg-accent px-3 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
              >
                + New folder
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenameVal(folder.name);
                  setFolderErr(null);
                  setRenameOpen(true);
                }}
                className="rounded-md border border-line bg-bg-2 px-3 py-1.5 font-mono text-xs text-ink-2 hover:text-ink"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirm("");
                  setFolderErr(null);
                  setDeleteOpen(true);
                }}
                className="rounded-md border border-bad/40 bg-bg-2 px-3 py-1.5 font-mono text-xs text-bad hover:bg-bad/15"
              >
                Delete
              </button>
            </>
          ) : (
            <Link
              href={`/dashboard/projects/${project.slug}/members`}
              className="rounded-md border border-line bg-bg-2 px-3 py-1.5 font-mono text-xs text-accent hover:border-accent"
            >
              Access Rules
            </Link>
          )}
        </div>
      </div>

      {/* Child Folders Strip */}
      {folder && folder.children && folder.children.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {folder.children.map((child: any) => (
            <Link
              key={child.id}
              href={`/dashboard/projects/${project.slug}/environments/${child.env_slug}`}
              className="inline-flex items-center gap-2 rounded-md border border-line bg-bg-2 px-3 py-1.5 font-mono text-xs text-ink hover:border-accent hover:text-accent"
            >
              <svg
                className="h-3.5 w-3.5 text-accent"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M2 5.5A1.5 1.5 0 0 1 3.5 4h3.62a1.5 1.5 0 0 1 1.06.44l1.38 1.38c.19.19.44.3.71.3h6.23A1.5 1.5 0 0 1 18 7.62v6.88A1.5 1.5 0 0 1 16.5 16h-13A1.5 1.5 0 0 1 2 14.5v-9Z" />
              </svg>
              <span>{child.name}</span>
              <span className="text-[10px] text-ink-2">
                ({child.variable_count})
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Toast / Status Notice */}
      {notice && (
        <div
          className={`flex items-center justify-between rounded-md border px-4 py-3 font-mono text-xs ${
            notice.type === "ok"
              ? "border-ok/40 bg-ok/10 text-ok"
              : notice.type === "warn"
              ? "border-warn/40 bg-warn/10 text-warn"
              : "border-bad/40 bg-bad/10 text-bad"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Pending Collaborator Proposals Banner on This Environment */}
      {pendingProposals.length > 0 && (
        <div className="space-y-2.5 rounded-lg border border-warn/40 bg-warn/5 p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-warn">
              ● {pendingProposals.length} Pending Change Proposal(s) for{" "}
              {environment.slug}
            </span>
            <span className="font-mono text-[11px] text-ink-2">
              {isOwnerOrAdmin
                ? "You have Owner/Admin authority to approve or reject"
                : "Awaiting project owner approval"}
            </span>
          </div>
          {pendingProposals.map((cp: any) => (
            <div
              key={cp.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-bg p-3"
            >
              <div>
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="text-ink">@{cp.author_handle}</span>
                  <span className="text-ink-2">
                    proposed on base {cp.base_revision}:
                  </span>
                  <span className="font-sans font-medium text-ink">
                    {cp.commit_message}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[11px]">
                  {cp.diff_summary?.map((d: any, i: number) => (
                    <span
                      key={i}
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

              {isOwnerOrAdmin ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleReviewProposal(cp.id, "APPROVE")}
                    className="rounded bg-ok px-3 py-1.5 font-mono text-xs font-medium text-bg hover:opacity-90"
                  >
                    Allow & Publish v{environment.current_revision_number + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewProposal(cp.id, "REJECT")}
                    className="rounded border border-bad/40 px-2.5 py-1.5 font-mono text-xs text-bad hover:bg-bad/10"
                  >
                    Reject
                  </button>
                </div>
              ) : (
                <span className="font-mono text-xs text-warn">
                  Awaiting project owner approval →
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Unsaved Changes / Commit Revision Bar */}
      {hasUnsavedChanges && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent bg-surface p-4">
          <div className="flex flex-1 items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder={`Describe your changes (e.g. "Added REDIS_URL")...`}
              className="w-full max-w-md rounded border border-line bg-bg px-3 py-1.5 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraftMap(null);
                setMode("table");
              }}
              className="rounded border border-line px-3 py-1.5 font-mono text-xs text-ink-2 hover:text-ink"
            >
              Discard changes
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveOrPropose}
              className={`rounded px-4 py-1.5 font-mono text-xs font-medium text-bg transition-colors ${
                isDirectEdit ? "bg-accent hover:bg-accent-hover" : "bg-warn hover:opacity-90"
              }`}
            >
              {saving
                ? "Encrypting..."
                : isDirectEdit
                ? `Save as immutable revision v${
                    environment.current_revision_number + 1
                  }`
                : "Submit Change Proposal to Owner →"}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        {/* Main Variables Interface */}
        <div className="space-y-4">
          {mode === "table" ? (
            <>
              {/* Add Variable Form */}
              {effective_permission?.write_mode !== "NONE" && (
                <form
                  onSubmit={handleAddVariable}
                  className="grid gap-2.5 rounded-lg border border-line bg-bg-2 p-3.5 sm:grid-cols-[1fr_1.4fr_auto]"
                >
                  <input
                    type="text"
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    placeholder="VARIABLE_KEY"
                    className="rounded border border-line bg-bg px-3 py-1.5 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newVal}
                    onChange={(e) => setNewVal(e.target.value)}
                    placeholder="Secret value (encrypted with AES-256-GCM)"
                    className="rounded border border-line bg-bg px-3 py-1.5 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded bg-surface px-3.5 py-1.5 font-mono text-xs font-medium text-ink hover:bg-accent hover:text-bg"
                  >
                    + Stage variable
                  </button>
                </form>
              )}

              {/* Search Bar */}
              <div className="flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search variables by key..."
                  className="w-full rounded-md border border-line bg-bg-2 px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                />
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-xs text-ink-2">
                    {filteredRows.length} variables
                  </span>
                  {displayRows.length > 0 &&
                    effective_permission?.write_mode !== "NONE" && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftMap({});
                          setCodeText("");
                          setCommitMessage(
                            `Cleared all variables in ${environment.slug}`
                          );
                        }}
                        className="rounded border border-bad/40 bg-bad/10 px-2.5 py-1.5 font-mono text-[11px] text-bad hover:bg-bad hover:text-bg"
                      >
                        Clear all
                      </button>
                    )}
                </div>
              </div>

              {/* Variables Table (KEY | VALUE | UPDATED | ACTIONS) */}
              <div className="overflow-hidden rounded-lg border border-line bg-bg-2">
                <div className="grid grid-cols-[1.2fr_1.5fr_0.7fr_auto] items-center border-b border-line bg-bg px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-ink-2">
                  <span>Key</span>
                  <span>Value</span>
                  <span className="hidden sm:inline">Updated</span>
                  <span className="text-right">Actions</span>
                </div>

                {filteredRows.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="font-mono text-xs text-ink">
                      No environment variables in {environment.slug} yet.
                    </p>
                    <p className="mt-1 text-xs text-ink-2">
                      Add a variable using the form above, or click{" "}
                      <button
                        type="button"
                        onClick={handleSwitchToCodeEditor}
                        className="font-mono text-accent underline"
                      >
                        {"{ } .env Code Editor"}
                      </button>{" "}
                      to paste your own `.env` file.
                    </p>
                  </div>
                ) : null}

                {filteredRows.map((v, idx) => {
                  const revealedVal =
                    (draftMap && draftMap[v.key]) ?? revealedMap[v.key];
                  const isRevealed = revealedVal !== undefined;
                  return (
                    <div
                      key={v.key}
                      className={`grid grid-cols-[1.2fr_1.5fr_0.7fr_auto] items-center gap-3 px-4 py-3 ${
                        idx > 0 ? "border-t border-line" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="truncate font-mono text-xs font-medium text-ink">
                          {v.key}
                        </span>
                        {v.isDraftNew && (
                          <span className="rounded bg-ok/15 px-1.5 py-0.5 font-mono text-[10px] text-ok">
                            staged
                          </span>
                        )}
                      </div>

                      <div className="truncate font-mono text-xs text-ink-2">
                        {isRevealed ? (
                          <span className="text-ink">{revealedVal}</span>
                        ) : (
                          <span>••••••••••••</span>
                        )}
                      </div>

                      <div className="hidden truncate font-mono text-[11px] text-ink-2 sm:block">
                        @{v.updated_by_handle || "owner"}
                      </div>

                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRevealSingle(v.key)}
                          className="rounded border border-line bg-bg px-2 py-1 font-mono text-[10px] text-ink-2 hover:border-ink-2 hover:text-ink"
                        >
                          {isRevealed ? "Hide" : "Reveal"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySingle(v.key)}
                          className="rounded border border-line bg-bg px-2 py-1 font-mono text-[10px] text-ink-2 hover:border-ink-2 hover:text-ink"
                        >
                          {copiedKey === v.key ? "Copied" : "Copy"}
                        </button>
                        {effective_permission?.write_mode !== "NONE" && (
                          <button
                            type="button"
                            onClick={() => handleDeleteKey(v.key)}
                            className="rounded border border-line bg-bg px-2 py-1 font-mono text-[10px] text-bad/80 hover:border-bad hover:text-bad"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* Code-Editor-Like Multiline .env Interface (Section 9) */
            <div className="overflow-hidden rounded-lg border border-line bg-bg-2">
              <div className="flex items-center justify-between border-b border-line bg-bg px-4 py-2.5 font-mono text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-accent">
                    {folder ? `${folder.path}/.env` : `.env.${environment.slug}`}
                  </span>
                  <span className="rounded bg-surface px-2 py-0.5 text-[10px] text-ink-2">
                    Multiline Editor · KEY=VALUE
                  </span>
                </div>
                <span className="text-[11px] text-ink-2">
                  {Object.keys(parseDotEnvText(codeText)).length} valid keys
                </span>
              </div>
              <div className="grid grid-cols-[44px_1fr] bg-bg font-mono text-xs leading-6">
                <div className="select-none border-r border-line bg-bg-2/50 py-3 text-center text-ink-2">
                  {codeText.split("\n").map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>
                <textarea
                  value={codeText}
                  onChange={(e) => setCodeText(e.target.value)}
                  rows={14}
                  spellCheck={false}
                  className="w-full resize-y bg-transparent p-3 font-mono text-xs leading-6 text-ink focus:outline-none"
                  placeholder="DATABASE_URL=postgresql://..."
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Immutable Revision Timeline */}
        <aside className="space-y-4">
          <div className="rounded-lg border border-line bg-bg-2 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-2">
                Revision History
              </h3>
              <Link
                href={`/dashboard/projects/${project.slug}/environments/${environment.slug}/history`}
                className="font-mono text-xs text-accent hover:underline"
              >
                Compare & Rollback →
              </Link>
            </div>

            <ul className="mt-3 space-y-2">
              {(revisions || []).slice(0, 6).map((r: any, idx: number) => (
                <li
                  key={r.id}
                  className="rounded-md border border-line bg-bg p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-semibold text-accent">
                      {r.revision_label}
                      {idx === 0 && (
                        <span className="ml-1.5 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] text-accent">
                          Latest
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-ink-2">
                      @{r.author_handle}
                    </span>
                  </div>
                  <p className="mt-1 text-ink">{r.commit_message}</p>
                  {r.approved_by_handle && (
                    <p className="mt-0.5 font-mono text-[10px] text-ok">
                      ✓ Approved by @{r.approved_by_handle}
                    </p>
                  )}
                  {r.changed_keys_summary?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 font-mono text-[10px]">
                      {r.changed_keys_summary.slice(0, 4).map((c: any, i: number) => (
                        <span
                          key={i}
                          className={`rounded px-1.5 py-0.2 ${
                            c.action === "+"
                              ? "bg-ok/15 text-ok"
                              : c.action === "~"
                              ? "bg-warn/15 text-warn"
                              : "bg-bad/15 text-bad"
                          }`}
                        >
                          {c.action} {c.key}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-line bg-bg-2 p-4 font-mono text-xs">
            <p className="text-ink-2">CLI Quick Pull</p>
            <div className="mt-2 rounded border border-line bg-bg p-2.5 text-ink">
              <span className="text-accent">$ </span>vault pull{" "}
              {folder ? `${project.slug}/${folder.path}` : environment.slug}
            </div>
          </div>
        </aside>
      </div>

      {/* Subfolder Create Modal */}
      {subCreateOpen && folder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => !folderBusy && setSubCreateOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-line bg-bg p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-ink">New folder</h3>
            <p className="mt-1 font-mono text-xs text-ink-2">
              {project.slug}/{folder.path}/
            </p>
            {folderErr && (
              <p className="mt-2 rounded border border-bad/40 bg-bad/10 px-2.5 py-1.5 font-mono text-xs text-bad">
                {folderErr}
              </p>
            )}
            <form onSubmit={handleCreateSubfolder} className="mt-4 space-y-4">
              <input
                type="text"
                autoFocus
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="folder-name"
                className="w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2/60 focus:border-accent focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={folderBusy}
                  onClick={() => setSubCreateOpen(false)}
                  className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={folderBusy || !subName.trim()}
                  className="rounded-md bg-accent px-3.5 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-40"
                >
                  {folderBusy ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Folder Modal */}
      {renameOpen && folder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => !folderBusy && setRenameOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-line bg-bg p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-ink">Rename folder</h3>
            {folderErr && (
              <p className="mt-2 rounded border border-bad/40 bg-bad/10 px-2.5 py-1.5 font-mono text-xs text-bad">
                {folderErr}
              </p>
            )}
            <form onSubmit={handleRenameFolder} className="mt-4 space-y-4">
              <input
                type="text"
                autoFocus
                required
                value={renameVal}
                onChange={(e) => setRenameVal(e.target.value)}
                className="w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={folderBusy}
                  onClick={() => setRenameOpen(false)}
                  className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={folderBusy || !renameVal.trim()}
                  className="rounded-md bg-accent px-3.5 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-40"
                >
                  {folderBusy ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Folder Modal */}
      {deleteOpen && folder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => !folderBusy && setDeleteOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-bad/40 bg-bg p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-bad">
              Delete &ldquo;{folder.name}&rdquo;
            </h3>
            {folderErr && (
              <p className="mt-2 rounded border border-bad/40 bg-bad/10 px-2.5 py-1.5 font-mono text-xs text-bad">
                {folderErr}
              </p>
            )}
            <form onSubmit={handleDeleteFolder} className="mt-4 space-y-4">
              <div>
                <label className="block font-mono text-xs text-ink-2">
                  Type{" "}
                  <code className="select-all rounded border border-line bg-bg-2 px-1 py-0.5 text-ink">
                    {folder.name}
                  </code>
                </label>
                <input
                  type="text"
                  autoFocus
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder={folder.name}
                  className="mt-2 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2/60 focus:border-bad focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={folderBusy}
                  onClick={() => setDeleteOpen(false)}
                  className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={folderBusy || deleteConfirm.trim() !== folder.name}
                  className="rounded-md bg-bad px-3.5 py-1.5 font-mono text-xs font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-35"
                >
                  {folderBusy ? "Deleting..." : "Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

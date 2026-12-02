"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { vaultFetch } from "../../../lib/api";
import { FolderManager, FolderItem } from "../../../components/FolderManager";

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<
    "overview" | "environments" | "folders" | "activity" | "settings"
  >("overview");
  const [loading, setLoading] = useState(true);
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);
  const [sourceEnv, setSourceEnv] = useState("development");
  const [targetEnv, setTargetEnv] = useState("staging");
  const [promotePreview, setPromotePreview] = useState<any>(null);
  const [selectedPromoteKeys, setSelectedPromoteKeys] = useState<string[]>([]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Settings form state
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editRepo, setEditRepo] = useState("");
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [deleting, setDeleting] = useState(false);

  const loadProject = async () => {
    setLoading(true);
    try {
      const res = await vaultFetch(`/projects/${projectId}/`);
      setData(res);
      setEditName(res.project.name);
      setEditDesc(res.project.description);
      setEditRepo(res.project.repository_url || "");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
    const onActorChange = () => loadProject();
    window.addEventListener("vault-actor-changed", onActorChange);
    return () =>
      window.removeEventListener("vault-actor-changed", onActorChange);
  }, [projectId]);

  const loadPromotionPreview = async (src: string, tgt: string) => {
    try {
      const res = await vaultFetch(
        `/projects/${projectId}/promote/?source=${src}&target=${tgt}`
      );
      setPromotePreview(res);
      setSelectedPromoteKeys(
        (res.candidates || [])
          .filter((c: any) => c.recommended)
          .map((c: any) => c.key)
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenPromote = () => {
    setPromoteModalOpen(true);
    loadPromotionPreview(sourceEnv, targetEnv);
  };

  const handleExecutePromote = async () => {
    try {
      const res = await vaultFetch(`/projects/${projectId}/promote/`, {
        method: "POST",
        body: JSON.stringify({
          source_env: sourceEnv,
          target_env: targetEnv,
          keys: selectedPromoteKeys,
        }),
      });
      setStatusNotice(res.message);
      setPromoteModalOpen(false);
      await loadProject();
    } catch (err: any) {
      setStatusNotice(err.message);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await vaultFetch(`/projects/${projectId}/`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName,
          description: editDesc,
          repository_url: editRepo,
        }),
      });
      setStatusNotice("Project settings updated.");
      await loadProject();
    } catch (err: any) {
      setStatusNotice(err.message);
    }
  };

  const handleDeleteProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = data?.project?.name || "";
    const targetSlug = data?.project?.slug || "";
    const trimmed = deleteConfirmInput.trim();
    const isMatch =
      trimmed === targetName ||
      trimmed === targetSlug ||
      trimmed.toLowerCase() === `delete ${targetName.toLowerCase()}` ||
      trimmed.toLowerCase() === `delete ${targetSlug.toLowerCase()}`;
    if (!isMatch) return;

    setDeleting(true);
    try {
      await vaultFetch(`/projects/${projectId}/`, { method: "DELETE" });
      router.push("/dashboard/projects");
    } catch (err: any) {
      setStatusNotice(err.message || "Could not delete project");
      setDeleting(false);
      setDeleteModalOpen(false);
    }
  };

  if (loading && !data) {
    return <div className="h-64 animate-pulse rounded-lg bg-surface" />;
  }

  if (!data?.project) {
    return (
      <div className="rounded-lg border border-line bg-bg-2 p-8 text-center">
        <p className="text-ink">Project not found.</p>
        <Link
          href="/dashboard/projects"
          className="mt-3 inline-block text-xs text-accent underline"
        >
          Back to projects
        </Link>
      </div>
    );
  }

  const {
    project,
    environments,
    folders = [],
    can_manage_folders = false,
    members,
    recent_revisions,
    proposals,
    activity,
  } = data;
  const folderBySlug = new Map<string, FolderItem>(
    (folders as FolderItem[])
      .filter((f) => f.env_slug)
      .map((f) => [f.env_slug as string, f])
  );
  const pendingProposals = (proposals || []).filter(
    (p: any) => p.status === "PENDING"
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Project Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs text-ink-2">
            <Link href="/dashboard/projects" className="hover:text-ink">
              Projects
            </Link>
            <span>/</span>
            <span className="text-ink">{project.slug}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight">
              {project.name}
            </h1>
            <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-ink-2">
              {project.framework}
            </span>
            <span className="rounded bg-ok/15 px-2 py-0.5 font-mono text-xs text-ok">
              AES-256-GCM Encrypted
            </span>
          </div>
          <p className="mt-1.5 text-sm text-ink-2">{project.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenPromote}
            className="rounded-md border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink hover:border-accent"
          >
            Promote environment ⇄
          </button>
          <Link
            href={`/dashboard/projects/${project.slug}/members`}
            className="rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
          >
            Team & Approval Rules ({members.length})
          </Link>
        </div>
      </div>

      {statusNotice && (
        <div className="flex items-center justify-between rounded-md border border-ok/40 bg-ok/10 px-4 py-2.5 font-mono text-xs text-ok">
          <span>✓ {statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-line">
        {(
          [
            { id: "overview", label: "Overview" },
            {
              id: "environments",
              label: `Environments (${environments.length})`,
            },
            {
              id: "folders",
              label: `Folders (${folders.length})`,
            },
            { id: "activity", label: "Activity & Audit" },
            { id: "settings", label: "Settings" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              activeTab === t.id
                ? "border-accent text-ink"
                : "border-transparent text-ink-2 hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
        <Link
          href={`/dashboard/projects/${project.slug}/members`}
          className="border-b-2 border-transparent px-4 py-2.5 text-xs font-medium text-ink-2 hover:text-ink"
        >
          Members & Permissions ({members.length})
        </Link>
      </div>

      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* Environments Grid */}
          <div>
            <h2 className="text-base font-semibold">Environments</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Select an environment to inspect variables, edit in the `.env`
              code editor, compare revisions, or roll back.
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {environments.map((e: any) => (
                <div
                  key={e.id}
                  className="flex flex-col justify-between rounded-lg border border-line bg-bg-2 p-5 transition-colors hover:border-accent/60"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            e.env_type === "PRODUCTION"
                              ? "bg-ok"
                              : e.env_type === "STAGING"
                              ? "bg-warn"
                              : "bg-ink-2"
                          }`}
                        />
                        <Link
                          href={`/dashboard/projects/${project.slug}/environments/${e.slug}`}
                          className="font-mono text-base font-semibold text-ink hover:text-accent"
                        >
                          {e.name}
                        </Link>
                      </div>
                      <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-accent">
                        {e.current_revision}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-ink-2">{e.description}</p>

                    <div className="mt-4 space-y-1.5 border-t border-line pt-3 font-mono text-xs">
                      <div className="flex justify-between">
                        <span className="text-ink-2">Encrypted keys:</span>
                        <span className="text-ink">{e.variable_count}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-2">Your write mode:</span>
                        <span
                          className={
                            e.effective_permission?.write_mode === "DIRECT_EDIT"
                              ? "text-ok"
                              : "text-warn"
                          }
                        >
                          {e.effective_permission?.write_mode === "DIRECT_EDIT"
                            ? "Direct edit"
                            : "Owner approval required"}
                        </span>
                      </div>
                      {e.pending_proposals_count > 0 && (
                        <div className="flex justify-between text-warn">
                          <span>Pending approvals:</span>
                          <span>{e.pending_proposals_count}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 pt-2">
                    <Link
                      href={`/dashboard/projects/${project.slug}/environments/${e.slug}`}
                      className="flex-1 rounded-md bg-surface px-3 py-1.5 text-center font-mono text-xs text-ink hover:bg-accent hover:text-bg"
                    >
                      Open variables →
                    </Link>
                    <Link
                      href={`/dashboard/projects/${project.slug}/environments/${e.slug}/history`}
                      className="rounded-md border border-line px-2.5 py-1.5 font-mono text-xs text-ink-2 hover:text-ink"
                    >
                      History
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Folders */}
          <FolderManager
            projectSlug={project.slug}
            folders={folders}
            canManage={can_manage_folders}
            onChanged={loadProject}
          />

          {/* Recent Revisions & Collaborator Access Summary */}
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="rounded-lg border border-line bg-bg-2 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Recent Revisions</h3>
                <span className="font-mono text-xs text-ink-2">
                  Immutable snapshots
                </span>
              </div>
              <ul className="mt-4 divide-y divide-line">
                {recent_revisions.slice(0, 8).map((r: any) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="text-accent">{r.revision_label}</span>
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-ink-2">
                          {folderBySlug.get(r.environment_slug)?.path ||
                            r.environment_slug}
                        </span>
                        <span className="truncate font-sans text-ink">
                          {r.commit_message}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-2">
                        authored by @{r.author_handle}
                        {r.approved_by_handle
                          ? ` · approved by @${r.approved_by_handle}`
                          : ""}
                      </p>
                    </div>
                    <Link
                      href={`/dashboard/projects/${project.slug}/environments/${r.environment_slug}/history`}
                      className="shrink-0 font-mono text-xs text-ink-2 hover:text-accent"
                    >
                      Diff →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-line bg-bg-2 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  Team & Approval Matrix
                </h3>
                <Link
                  href={`/dashboard/projects/${project.slug}/members`}
                  className="font-mono text-xs text-accent hover:underline"
                >
                  Configure →
                </Link>
              </div>
              <p className="mt-1 text-xs text-ink-2">
                Collaborators on this project and their production write policy:
              </p>
              <ul className="mt-4 divide-y divide-line">
                {members.map((m: any) => {
                  const prodPerm = m.permissions?.production?.write_mode;
                  return (
                    <li
                      key={m.member_id}
                      className="flex items-center justify-between py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-medium text-ink">
                          {m.user.name}
                        </span>
                        <span className="ml-1.5 font-mono text-[11px] text-ink-2">
                          @{m.user.handle} · {m.role}
                        </span>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                          prodPerm === "DIRECT_EDIT"
                            ? "bg-ok/15 text-ok"
                            : "bg-warn/15 text-warn"
                        }`}
                      >
                        prod:{" "}
                        {prodPerm === "DIRECT_EDIT"
                          ? "Direct edit"
                          : "Owner approval"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {pendingProposals.length > 0 && (
                <div className="mt-4 rounded-md border border-warn/40 bg-warn/10 p-3 text-xs text-warn">
                  {pendingProposals.length} pending change proposal(s) waiting
                  for approval.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "environments" && (
        <div className="grid gap-4">
          {environments.map((e: any) => (
            <div
              key={e.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-bg-2 p-5"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-lg font-semibold">
                    {e.name}
                  </span>
                  <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-accent">
                    {e.current_revision}
                  </span>
                  <span className="font-mono text-xs text-ink-2">
                    {e.variable_count} variables
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-2">{e.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/projects/${project.slug}/environments/${e.slug}/history`}
                  className="rounded-md border border-line px-3 py-1.5 font-mono text-xs text-ink-2 hover:text-ink"
                >
                  Version history
                </Link>
                <Link
                  href={`/dashboard/projects/${project.slug}/environments/${e.slug}`}
                  className="rounded-md bg-accent px-3.5 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
                >
                  Manage variables →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "folders" && (
        <FolderManager
          projectSlug={project.slug}
          folders={folders}
          canManage={can_manage_folders}
          onChanged={loadProject}
        />
      )}

      {activeTab === "activity" && (
        <div className="rounded-lg border border-line bg-bg-2 p-5">
          <h3 className="text-sm font-semibold">Project Audit Trail</h3>
          <ul className="mt-4 divide-y divide-line">
            {activity.map((ev: any) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <span className="mr-2 rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-accent">
                    {ev.event_type}
                  </span>
                  <span className="text-ink">{ev.summary}</span>
                </div>
                <span className="font-mono text-[11px] text-ink-2">
                  {ev.actor_label} ·{" "}
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeTab === "settings" && (
        <div className="max-w-xl space-y-6">
          <form
            onSubmit={handleSaveSettings}
            className="space-y-4 rounded-lg border border-line bg-bg-2 p-6"
          >
            <h3 className="text-base font-semibold">Project Configuration</h3>
            <div>
              <label className="block text-xs text-ink-2">Project name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-2">Description</label>
              <input
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-2">Repository URL</label>
              <input
                type="text"
                value={editRepo}
                onChange={(e) => setEditRepo(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-accent px-4 py-2 text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
            >
              Save changes
            </button>
          </form>

          <div className="rounded-lg border border-bad/40 bg-bad/5 p-6">
            <h3 className="text-sm font-semibold text-bad">Danger Zone</h3>
            <p className="mt-1 text-xs text-ink-2">
              Permanently delete{" "}
              <strong className="font-mono text-ink">{project.name}</strong>,
              all of its environments, and its encrypted revision history. This
              action cannot be undone.
            </p>
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmInput("");
                setDeleteModalOpen(true);
              }}
              className="mt-4 rounded-md border border-bad/50 bg-bad/15 px-4 py-2 font-mono text-xs text-bad transition-colors hover:bg-bad hover:text-bg"
            >
              Delete project...
            </button>
          </div>
        </div>
      )}

      {/* Delete Project Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => !deleting && setDeleteModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-bad/40 bg-bg p-6 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-bad">
                Delete project &ldquo;{project.name}&rdquo;
              </h3>
              <span className="rounded bg-bad/15 px-2 py-0.5 font-mono text-[10px] text-bad">
                Irreversible
              </span>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-ink-2">
              This will permanently delete the{" "}
              <strong className="font-mono text-ink">{project.name}</strong>{" "}
              project, its{" "}
              <strong className="font-mono text-ink">
                {environments.length} environment(s)
              </strong>
              , all encrypted variables, and immutable revision snapshots.
            </p>

            <form onSubmit={handleDeleteProject} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs text-ink-2">
                  To confirm, type{" "}
                  <code className="select-all rounded border border-line bg-bg-2 px-1.5 py-0.5 font-mono text-xs text-ink">
                    {project.name}
                  </code>{" "}
                  (or{" "}
                  <code className="select-all rounded border border-line bg-bg-2 px-1.5 py-0.5 font-mono text-xs text-bad">
                    Delete {project.name}
                  </code>
                  ) below:
                </label>
                <input
                  type="text"
                  autoFocus
                  value={deleteConfirmInput}
                  onChange={(e) => setDeleteConfirmInput(e.target.value)}
                  placeholder={project.name}
                  className="mt-2 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2/60 focus:border-bad focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteModalOpen(false)}
                  className="rounded-md border border-line px-3.5 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    deleting ||
                    !(
                      deleteConfirmInput.trim() === project.name ||
                      deleteConfirmInput.trim() === project.slug ||
                      deleteConfirmInput.trim().toLowerCase() ===
                        `delete ${project.name.toLowerCase()}` ||
                      deleteConfirmInput.trim().toLowerCase() ===
                        `delete ${project.slug.toLowerCase()}`
                    )
                  }
                  className="rounded-md bg-bad px-4 py-1.5 font-mono text-xs font-medium text-bg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {deleting
                    ? "Deleting project..."
                    : `Delete ${project.name}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Environment Promotion Modal (Section 11) */}
      {promoteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => setPromoteModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-lg border border-line bg-bg p-6 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-ink">
              Promote configuration between environments
            </h3>
            <p className="mt-1 text-xs text-ink-2">
              Compare HMAC-SHA-256 fingerprints across environments. Environment-specific
              secrets are protected from accidental overwrite unless explicitly
              selected.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[11px] text-ink-2">
                  Source Environment
                </label>
                <select
                  value={sourceEnv}
                  onChange={(e) => {
                    setSourceEnv(e.target.value);
                    loadPromotionPreview(e.target.value, targetEnv);
                  }}
                  className="mt-1 w-full rounded border border-line bg-bg px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                >
                  {environments.map((e: any) => (
                    <option key={e.slug} value={e.slug}>
                      {e.slug} ({e.current_revision})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[11px] text-ink-2">
                  Target Environment
                </label>
                <select
                  value={targetEnv}
                  onChange={(e) => {
                    setTargetEnv(e.target.value);
                    loadPromotionPreview(sourceEnv, e.target.value);
                  }}
                  className="mt-1 w-full rounded border border-line bg-bg px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                >
                  {environments.map((e: any) => (
                    <option key={e.slug} value={e.slug}>
                      {e.slug} ({e.current_revision})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {promotePreview?.is_production_target && (
              <div className="mt-3 rounded border border-warn/40 bg-warn/10 px-3 py-2 font-mono text-xs text-warn">
                ! Target is PRODUCTION. If your account is set to Approval
                Required, this promotion will create a Change Proposal for
                the project owner to approve.
              </div>
            )}

            <div className="mt-4 max-h-60 overflow-y-auto rounded border border-line bg-bg-2 p-3">
              {promotePreview?.candidates?.length === 0 ? (
                <p className="font-mono text-xs text-ink-2">
                  No differences detected between {sourceEnv} and {targetEnv}.
                </p>
              ) : (
                <ul className="space-y-2">
                  {promotePreview?.candidates?.map((c: any) => {
                    const checked = selectedPromoteKeys.includes(c.key);
                    return (
                      <li
                        key={c.key}
                        className="flex items-center justify-between gap-2 rounded border border-line bg-bg px-3 py-2 font-mono text-xs"
                      >
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedPromoteKeys((prev) =>
                                checked
                                  ? prev.filter((k) => k !== c.key)
                                  : [...prev, c.key]
                              )
                            }
                          />
                          <span className="text-ink">{c.key}</span>
                        </label>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              c.status === "MISSING_IN_TARGET"
                                ? "bg-ok/15 text-ok"
                                : "bg-warn/15 text-warn"
                            }`}
                          >
                            {c.status === "MISSING_IN_TARGET"
                              ? "+ New key"
                              : "~ Value differs"}
                          </span>
                          <span className="rounded bg-surface px-1.5 py-0.5 text-ink-2">
                            {c.is_shared_config
                              ? "Shared config"
                              : "Env-specific secret"}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPromoteModalOpen(false)}
                className="rounded border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedPromoteKeys.length === 0}
                onClick={handleExecutePromote}
                className="rounded bg-accent px-4 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-40"
              >
                Promote {selectedPromoteKeys.length} key(s) → {targetEnv}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { vaultFetch } from "../lib/api";

export interface FolderItem {
  id: string;
  name: string;
  parent_id: string | null;
  path: string;
  env_slug: string | null;
  variable_count: number;
  current_revision: string;
  updated_at: string;
}

interface FolderNode extends FolderItem {
  children: FolderNode[];
}

function buildTree(items: FolderItem[]): FolderNode[] {
  const map = new Map<string, FolderNode>();
  for (const item of items) {
    map.set(item.id, { ...item, children: [] });
  }
  const roots: FolderNode[] = [];
  for (const node of map.values()) {
    if (node.parent_id && map.has(node.parent_id)) {
      map.get(node.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortNodes = (nodes: FolderNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(roots);
  return roots;
}

export function FolderManager({
  projectSlug,
  folders,
  canManage,
  onChanged,
}: {
  projectSlug: string;
  folders: FolderItem[];
  canManage: boolean;
  onChanged: () => Promise<void> | void;
}) {
  const [createParent, setCreateParent] = useState<FolderItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [renameTarget, setRenameTarget] = useState<FolderItem | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<FolderItem | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tree = buildTree(folders || []);

  const openCreate = (parent: FolderItem | null) => {
    setCreateParent(parent);
    setNewName("");
    setError(null);
    setCreateOpen(true);
  };

  const openRename = (folder: FolderItem) => {
    setRenameTarget(folder);
    setRenameValue(folder.name);
    setError(null);
  };

  const openDelete = (folder: FolderItem) => {
    setDeleteTarget(folder);
    setDeleteConfirm("");
    setError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await vaultFetch(`/projects/${projectSlug}/folders/`, {
        method: "POST",
        body: JSON.stringify({
          name: newName.trim(),
          parent_id: createParent ? createParent.id : null,
        }),
      });
      setCreateOpen(false);
      await onChanged();
    } catch (err: any) {
      setError(err.message || "Failed to create folder");
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await vaultFetch(`/projects/${projectSlug}/folders/${renameTarget.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ name: renameValue.trim() }),
      });
      setRenameTarget(null);
      await onChanged();
    } catch (err: any) {
      setError(err.message || "Failed to rename folder");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    if (deleteConfirm.trim() !== deleteTarget.name) return;
    setBusy(true);
    setError(null);
    try {
      await vaultFetch(`/projects/${projectSlug}/folders/${deleteTarget.id}/`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      await onChanged();
    } catch (err: any) {
      setError(err.message || "Failed to delete folder");
    } finally {
      setBusy(false);
    }
  };

  const renderNode = (node: FolderNode, depth: number) => (
    <div key={node.id}>
      <div
        className="group flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 first:border-t-0 hover:bg-surface/50"
        style={{ paddingLeft: `${16 + depth * 22}px` }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <svg
            className="h-4 w-4 shrink-0 text-accent"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M2 5.5A1.5 1.5 0 0 1 3.5 4h3.62a1.5 1.5 0 0 1 1.06.44l1.38 1.38c.19.19.44.3.71.3h6.23A1.5 1.5 0 0 1 18 7.62v6.88A1.5 1.5 0 0 1 16.5 16h-13A1.5 1.5 0 0 1 2 14.5v-9Z" />
          </svg>
          {node.env_slug ? (
            <Link
              href={`/dashboard/projects/${projectSlug}/environments/${node.env_slug}`}
              className="truncate font-mono text-sm font-medium text-ink hover:text-accent"
            >
              {node.name}
            </Link>
          ) : (
            <span className="truncate font-mono text-sm font-medium text-ink">
              {node.name}
            </span>
          )}
          <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-2">
            .env
          </span>
          <span className="font-mono text-xs text-ink-2">
            {node.variable_count} {node.variable_count === 1 ? "key" : "keys"}
          </span>
          <span className="rounded border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] text-accent">
            {node.current_revision}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {node.env_slug && (
            <Link
              href={`/dashboard/projects/${projectSlug}/environments/${node.env_slug}`}
              className="rounded border border-line bg-bg px-2.5 py-1 font-mono text-[11px] text-ink hover:border-accent hover:text-accent"
            >
              Open
            </Link>
          )}
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => openCreate(node)}
                className="rounded border border-line bg-bg px-2 py-1 font-mono text-[11px] text-ink-2 hover:border-accent hover:text-ink"
              >
                + Folder
              </button>
              <button
                type="button"
                onClick={() => openRename(node)}
                className="rounded border border-line bg-bg px-2 py-1 font-mono text-[11px] text-ink-2 hover:border-ink-2 hover:text-ink"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => openDelete(node)}
                className="rounded border border-bad/40 bg-bg px-2 py-1 font-mono text-[11px] text-bad hover:bg-bad/15"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>
      {node.children.map((child) => renderNode(child, depth + 1))}
    </div>
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Folders</h2>
        {canManage && (
          <button
            type="button"
            onClick={() => openCreate(null)}
            className="rounded-md bg-accent px-3 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
          >
            + New folder
          </button>
        )}
      </div>

      {tree.length > 0 ? (
        <div className="mt-3 overflow-hidden rounded-lg border border-line bg-bg-2">
          {tree.map((node) => renderNode(node, 0))}
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-dashed border-line bg-bg-2/60 px-4 py-4">
          <span className="font-mono text-xs text-ink-2">No folders yet</span>
          {canManage && (
            <button
              type="button"
              onClick={() => openCreate(null)}
              className="rounded border border-line bg-surface px-2.5 py-1 font-mono text-xs text-ink hover:border-accent"
            >
              + New folder
            </button>
          )}
        </div>
      )}

      {/* Create Folder Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => !busy && setCreateOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-line bg-bg p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-ink">New folder</h3>
            {createParent && (
              <p className="mt-1 font-mono text-xs text-ink-2">
                {projectSlug}/{createParent.path}/
              </p>
            )}
            {error && (
              <p className="mt-2 rounded border border-bad/40 bg-bad/10 px-2.5 py-1.5 font-mono text-xs text-bad">
                {error}
              </p>
            )}
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <input
                type="text"
                autoFocus
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="folder-name"
                className="w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2/60 focus:border-accent focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !newName.trim()}
                  className="rounded-md bg-accent px-3.5 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-40"
                >
                  {busy ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Folder Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => !busy && setRenameTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-line bg-bg p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-ink">Rename folder</h3>
            {error && (
              <p className="mt-2 rounded border border-bad/40 bg-bad/10 px-2.5 py-1.5 font-mono text-xs text-bad">
                {error}
              </p>
            )}
            <form onSubmit={handleRename} className="mt-4 space-y-4">
              <input
                type="text"
                autoFocus
                required
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRenameTarget(null)}
                  className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !renameValue.trim()}
                  className="rounded-md bg-accent px-3.5 py-1.5 font-mono text-xs font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-40"
                >
                  {busy ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Folder Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => !busy && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-bad/40 bg-bg p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-bad">
              Delete &ldquo;{deleteTarget.name}&rdquo;
            </h3>
            {error && (
              <p className="mt-2 rounded border border-bad/40 bg-bad/10 px-2.5 py-1.5 font-mono text-xs text-bad">
                {error}
              </p>
            )}
            <form onSubmit={handleDelete} className="mt-4 space-y-4">
              <div>
                <label className="block font-mono text-xs text-ink-2">
                  Type{" "}
                  <code className="select-all rounded border border-line bg-bg-2 px-1 py-0.5 text-ink">
                    {deleteTarget.name}
                  </code>
                </label>
                <input
                  type="text"
                  autoFocus
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder={deleteTarget.name}
                  className="mt-2 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2/60 focus:border-bad focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || deleteConfirm.trim() !== deleteTarget.name}
                  className="rounded-md bg-bad px-3.5 py-1.5 font-mono text-xs font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-35"
                >
                  {busy ? "Deleting..." : "Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

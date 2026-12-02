"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { vaultFetch } from "../../../../../../lib/api";

export default function EnvironmentHistoryPage({
  params,
}: {
  params: Promise<{ projectId: string; environmentId: string }>;
}) {
  const { projectId, environmentId } = use(params);
  const [envData, setEnvData] = useState<any>(null);
  const [baseRev, setBaseRev] = useState<number | null>(null);
  const [targetRev, setTargetRev] = useState<number | null>(null);
  const [diffData, setDiffData] = useState<any>(null);
  const [rollingBack, setRollingBack] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadHistory = async () => {
    const res = await vaultFetch(
      `/projects/${projectId}/environments/${environmentId}/`
    );
    setEnvData(res);
    const revs = res.revisions || [];
    if (revs.length > 0) {
      const latest = revs[0].revision_number;
      const prev = revs.length > 1 ? revs[1].revision_number : latest;
      setTargetRev(latest);
      setBaseRev(prev);
      loadComparison(prev, latest);
    }
  };

  const loadComparison = async (b: number, t: number) => {
    const cmp = await vaultFetch(
      `/projects/${projectId}/environments/${environmentId}/compare/?base=${b}&target=${t}`
    );
    setDiffData(cmp);
  };

  useEffect(() => {
    loadHistory();
  }, [projectId, environmentId]);

  const handleRollback = async (revNumber: number) => {
    setRollingBack(true);
    setNotice(null);
    try {
      const res = await vaultFetch(
        `/projects/${projectId}/environments/${environmentId}/rollback/`,
        {
          method: "POST",
          body: JSON.stringify({ target_revision_number: revNumber }),
        }
      );
      setNotice(res.message);
      await loadHistory();
    } catch (err: any) {
      setNotice(err.message);
    } finally {
      setRollingBack(false);
    }
  };

  if (!envData) {
    return <div className="h-72 animate-pulse rounded-lg bg-surface" />;
  }

  const revisions = envData.revisions || [];
  const currentRevNum = envData.environment.current_revision_number;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs text-ink-2">
            <Link
              href={`/dashboard/projects/${projectId}`}
              className="hover:text-ink"
            >
              {projectId}
            </Link>
            <span>/</span>
            <Link
              href={`/dashboard/projects/${projectId}/environments/${environmentId}`}
              className="hover:text-ink"
            >
              {envData.folder ? envData.folder.path : environmentId}
            </Link>
            <span>/</span>
            <span className="text-accent">history</span>
          </div>
          <h1 className="mt-2 font-mono text-2xl font-semibold">
            Immutable Version History & Diff
          </h1>
          <p className="mt-1 text-xs text-ink-2">
            Every save creates an immutable encrypted revision. Rollbacks restore
            a previous snapshot by minting a new revision (e.g. v12 → rollback
            to v10 → creates v13).
          </p>
        </div>

        <Link
          href={`/dashboard/projects/${projectId}/environments/${environmentId}`}
          className="rounded-md border border-line bg-surface px-3.5 py-1.5 font-mono text-xs text-ink hover:border-accent"
        >
          ← Back to variables
        </Link>
      </div>

      {notice && (
        <div className="rounded-md border border-ok/40 bg-ok/10 px-4 py-2.5 font-mono text-xs text-ok">
          ✓ {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[310px_1fr]">
        {/* Left: Revision List */}
        <div className="space-y-2 rounded-lg border border-line bg-bg-2 p-4">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-2">
            Revisions ({revisions.length})
          </h2>
          <ul className="space-y-2 pt-2">
            {revisions.map((r: any) => {
              const isLatest = r.revision_number === currentRevNum;
              const isSelectedTarget = targetRev === r.revision_number;
              return (
                <li
                  key={r.id}
                  className={`rounded-md border p-3 transition-colors ${
                    isSelectedTarget
                      ? "border-accent bg-surface"
                      : "border-line bg-bg"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="font-semibold text-accent">
                      {r.revision_label}
                      {isLatest && (
                        <span className="ml-2 rounded bg-ok/15 px-1.5 py-0.5 text-[10px] text-ok">
                          Latest
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-ink-2">
                      @{r.author_handle}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink">{r.commit_message}</p>
                  {r.approved_by_handle && (
                    <p className="mt-0.5 font-mono text-[10px] text-ok">
                      Approved by @{r.approved_by_handle}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = Math.max(1, r.revision_number - 1);
                        setTargetRev(r.revision_number);
                        setBaseRev(prev);
                        loadComparison(prev, r.revision_number);
                      }}
                      className="font-mono text-[11px] text-accent hover:underline"
                    >
                      Inspect diff
                    </button>

                    {!isLatest && (
                      <button
                        type="button"
                        disabled={rollingBack}
                        onClick={() => handleRollback(r.revision_number)}
                        className="rounded border border-line bg-bg-2 px-2 py-0.5 font-mono text-[10px] text-ink hover:border-accent hover:text-accent"
                      >
                        Roll back to {r.revision_label} → v{currentRevNum + 1}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right: Side-by-Side Fingerprint Diff Viewer */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-bg-2 p-4">
            <div className="flex items-center gap-3 font-mono text-xs">
              <div>
                <label className="mr-2 text-ink-2">Base:</label>
                <select
                  value={baseRev || ""}
                  onChange={(e) => {
                    const b = Number(e.target.value);
                    setBaseRev(b);
                    if (targetRev) loadComparison(b, targetRev);
                  }}
                  className="rounded border border-line bg-bg px-2.5 py-1 text-ink focus:border-accent focus:outline-none"
                >
                  {revisions.map((r: any) => (
                    <option key={r.id} value={r.revision_number}>
                      {r.revision_label} ({r.commit_message.slice(0, 26)})
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-ink-2">→</span>
              <div>
                <label className="mr-2 text-ink-2">Target:</label>
                <select
                  value={targetRev || ""}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    setTargetRev(t);
                    if (baseRev) loadComparison(baseRev, t);
                  }}
                  className="rounded border border-line bg-bg px-2.5 py-1 text-ink focus:border-accent focus:outline-none"
                >
                  {revisions.map((r: any) => (
                    <option key={r.id} value={r.revision_number}>
                      {r.revision_label} ({r.commit_message.slice(0, 26)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <span className="font-mono text-[11px] text-ink-2">
              Zero-plaintext HMAC-SHA-256 comparison
            </span>
          </div>

          {diffData && (
            <div className="overflow-hidden rounded-lg border border-line bg-bg-2">
              <div className="grid grid-cols-[60px_1.3fr_1fr_1fr] border-b border-line bg-bg px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-ink-2">
                <span>Diff</span>
                <span>Variable Key</span>
                <span>{diffData.base_revision.label} (HMAC)</span>
                <span>{diffData.target_revision.label} (HMAC)</span>
              </div>

              {diffData.diffs.map((d: any) => (
                <div
                  key={d.key}
                  className={`grid grid-cols-[60px_1.3fr_1fr_1fr] items-center border-t border-line px-4 py-2.5 font-mono text-xs ${
                    d.action === "+"
                      ? "bg-ok/10 text-ok"
                      : d.action === "~"
                      ? "bg-warn/10 text-warn"
                      : d.action === "-"
                      ? "bg-bad/10 text-bad"
                      : "text-ink-2"
                  }`}
                >
                  <span className="font-semibold">{d.action}</span>
                  <span className="text-ink">{d.key}</span>
                  <span>
                    {d.base_fingerprint ? `hmac:${d.base_fingerprint}` : "—"}
                  </span>
                  <span>
                    {d.target_fingerprint
                      ? `hmac:${d.target_fingerprint}`
                      : "removed"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { vaultFetch } from "../../lib/api";

export default function ProjectsListPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    vaultFetch("/dashboard/")
      .then((res) => setProjects(res.projects || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-ink-2">
            Manage encrypted environment configurations, revision history, and
            collaborator permissions.
          </p>
        </div>
        <Link
          href="/dashboard/projects/new"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-bg transition-colors hover:bg-accent-hover"
        >
          + New project
        </Link>
      </div>

      <div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter projects by name or description..."
          className="w-full max-w-md rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-lg bg-surface" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="rounded-lg border border-line bg-bg-2 p-5 transition-colors hover:border-ink-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/dashboard/projects/${p.slug}`}
                      className="font-mono text-lg font-semibold text-ink hover:text-accent"
                    >
                      {p.name}
                    </Link>
                    <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-accent">
                      Latest {p.latest_revision}
                    </span>
                    <span className="rounded border border-line bg-bg px-2 py-0.5 font-mono text-xs text-ink">
                      {p.total_variable_count ??
                        (p.environments || []).reduce(
                          (sum: number, e: any) => sum + (e.variable_count || 0),
                          0
                        )}{" "}
                      vars
                    </span>
                    {p.folder_count > 0 && (
                      <span className="rounded border border-line bg-bg px-2 py-0.5 font-mono text-xs text-ink-2">
                        {p.folder_count}{" "}
                        {p.folder_count === 1 ? "folder" : "folders"}
                      </span>
                    )}
                    <span className="rounded bg-bg px-2 py-0.5 font-mono text-xs text-ink-2">
                      {p.framework}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-ink-2">{p.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/projects/${p.slug}/members`}
                    className="rounded-md border border-line bg-bg px-3 py-1.5 font-mono text-xs text-ink-2 hover:text-ink"
                  >
                    Members ({p.member_count})
                  </Link>
                  <Link
                    href={`/dashboard/projects/${p.slug}`}
                    className="rounded-md bg-surface px-3 py-1.5 font-mono text-xs text-ink hover:bg-accent hover:text-bg"
                  >
                    Manage project →
                  </Link>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3.5">
                {p.environments?.map((e: any) => (
                  <Link
                    key={e.id}
                    href={`/dashboard/projects/${p.slug}/environments/${e.slug}`}
                    className="flex items-center gap-2 rounded border border-line bg-bg px-3 py-1.5 font-mono text-xs hover:border-accent"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        e.env_type === "PRODUCTION"
                          ? "bg-ok"
                          : e.env_type === "STAGING"
                          ? "bg-warn"
                          : "bg-ink-2"
                      }`}
                    />
                    <span>{e.slug}</span>
                    <span className="text-accent">{e.current_revision}</span>
                    <span className="text-ink-2">· {e.variable_count} vars</span>
                  </Link>
                ))}
                {p.folders?.map((f: any) => (
                  <Link
                    key={f.id}
                    href={`/dashboard/projects/${p.slug}/environments/${f.env_slug}`}
                    className="flex items-center gap-2 rounded border border-line bg-bg px-3 py-1.5 font-mono text-xs transition-colors hover:border-accent"
                  >
                    <svg
                      className="h-3.5 w-3.5 shrink-0 text-accent"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M2 5.5A1.5 1.5 0 0 1 3.5 4h3.62a1.5 1.5 0 0 1 1.06.44l1.38 1.38c.19.19.44.3.71.3h6.23A1.5 1.5 0 0 1 18 7.62v6.88A1.5 1.5 0 0 1 16.5 16h-13A1.5 1.5 0 0 1 2 14.5v-9Z" />
                    </svg>
                    <span>{f.path}</span>
                    <span className="text-accent">{f.current_revision}</span>
                    <span className="text-ink-2">· {f.variable_count} vars</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

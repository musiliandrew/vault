"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { vaultFetch } from "../../lib/api";

export default function GlobalEnvironmentsPage() {
  const [projects, setProjects] = useState<any[]>([]);

  useEffect(() => {
    vaultFetch("/dashboard/").then((res) => setProjects(res.projects || []));
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Workspace Environments Matrix
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          Compare revision numbers and variable counts across every project&apos;s
          development, staging, and production environments.
        </p>
      </div>

      <div className="space-y-4">
        {projects.map((p) => (
          <div
            key={p.id}
            className="rounded-lg border border-line bg-bg-2 p-5"
          >
            <div className="flex items-center justify-between">
              <Link
                href={`/dashboard/projects/${p.slug}`}
                className="font-mono text-base font-semibold text-ink hover:text-accent"
              >
                {p.name}
              </Link>
              <Link
                href={`/dashboard/projects/${p.slug}`}
                className="font-mono text-xs text-accent hover:underline"
              >
                Promote between environments →
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {p.environments?.map((e: any) => (
                <Link
                  key={e.id}
                  href={`/dashboard/projects/${p.slug}/environments/${e.slug}`}
                  className="rounded-md border border-line bg-bg p-3.5 transition-colors hover:border-accent"
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="font-semibold text-ink">{e.slug}</span>
                    <span className="text-accent">{e.current_revision}</span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-ink-2">
                    {e.variable_count} encrypted variables
                  </p>
                </Link>
              ))}
            </div>
            {p.folders?.length > 0 && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-ink-2">
                  Folders ({p.folders.length})
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {p.folders.map((f: any) => (
                    <Link
                      key={f.id}
                      href={`/dashboard/projects/${p.slug}/environments/${f.env_slug}`}
                      className="rounded-md border border-line bg-bg p-3.5 transition-colors hover:border-accent"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-xs">
                        <span className="flex items-center gap-1.5 truncate font-semibold text-ink">
                          <svg
                            className="h-3.5 w-3.5 shrink-0 text-accent"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <path d="M2 5.5A1.5 1.5 0 0 1 3.5 4h3.62a1.5 1.5 0 0 1 1.06.44l1.38 1.38c.19.19.44.3.71.3h6.23A1.5 1.5 0 0 1 18 7.62v6.88A1.5 1.5 0 0 1 16.5 16h-13A1.5 1.5 0 0 1 2 14.5v-9Z" />
                          </svg>
                          <span className="truncate">{f.path}</span>
                        </span>
                        <span className="shrink-0 text-accent">
                          {f.current_revision}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-xs text-ink-2">
                        {f.variable_count} encrypted variables
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

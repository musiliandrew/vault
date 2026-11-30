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
          </div>
        ))}
      </div>
    </div>
  );
}

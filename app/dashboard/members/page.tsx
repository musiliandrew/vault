"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { vaultFetch } from "../../lib/api";

export default function WorkspaceMembersPage() {
  const [projects, setProjects] = useState<any[]>([]);

  useEffect(() => {
    vaultFetch("/dashboard/").then((res) => setProjects(res.projects || []));
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Workspace Collaborators & Project Access
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          Select a project below to invite collaborators and configure whether
          they can edit environments directly or require owner approval.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <div
            key={p.id}
            className="flex flex-col justify-between rounded-lg border border-line bg-bg-2 p-5"
          >
            <div>
              <h2 className="font-mono text-base font-semibold text-ink">
                {p.name}
              </h2>
              <p className="mt-1 text-xs text-ink-2">{p.description}</p>
              <p className="mt-3 font-mono text-xs text-accent">
                {p.member_count} active member(s)
              </p>
            </div>
            <Link
              href={`/dashboard/projects/${p.slug}/members`}
              className="mt-5 inline-block rounded-md bg-surface px-3.5 py-2 text-center font-mono text-xs text-ink hover:bg-accent hover:text-bg"
            >
              Manage permissions & approvals →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

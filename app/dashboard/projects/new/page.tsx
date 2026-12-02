"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { vaultFetch } from "../../../lib/api";

export default function NewProjectPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [framework, setFramework] = useState("Next.js + Django");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [envs, setEnvs] = useState<string[]>([
    "development",
    "staging",
    "production",
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleEnv = (slug: string) => {
    setEnvs((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await vaultFetch<{ slug: string }>("/projects/", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          framework,
          repository_url: repositoryUrl,
          environments:
            envs.length > 0 ? envs : ["development", "staging", "production"],
        }),
      });
      router.push(`/dashboard/projects/${res.slug}`);
    } catch (err: any) {
      setError(err.message || "Could not create project");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/projects"
          className="font-mono text-xs text-ink-2 hover:text-ink"
        >
          ← Back to projects
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Create a new project
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          Start solo with encrypted environments, then invite collaborators
          whenever you&apos;re ready.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-bad/40 bg-bad/10 px-4 py-2.5 text-xs text-bad">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="space-y-5 rounded-lg border border-line bg-bg-2 p-6"
      >
        <div>
          <label className="block text-xs font-medium text-ink-2">
            Project name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. quantiq-worker-service"
            className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-2">
            Description
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief summary of this service or application"
            className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-ink-2">
              Framework / Stack
            </label>
            <input
              type="text"
              value={framework}
              onChange={(e) => setFramework(e.target.value)}
              placeholder="Django / Next.js / FastAPI"
              className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-2">
              Repository URL
            </label>
            <input
              type="text"
              value={repositoryUrl}
              onChange={(e) => setRepositoryUrl(e.target.value)}
              placeholder="https://github.com/org/repo"
              className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-2">
            Initial Environments
          </label>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {["development", "staging", "production"].map((envSlug) => {
              const active = envs.includes(envSlug);
              return (
                <button
                  key={envSlug}
                  type="button"
                  onClick={() => toggleEnv(envSlug)}
                  className={`flex items-center justify-between rounded-md border px-3 py-2 font-mono text-xs ${
                    active
                      ? "border-accent bg-surface text-ink"
                      : "border-line bg-bg text-ink-2"
                  }`}
                >
                  <span>{envSlug}</span>
                  <span>{active ? "✓" : "+"}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-line pt-4">
          <Link
            href="/dashboard/projects"
            className="rounded-md border border-line px-4 py-2 text-sm text-ink-2 hover:text-ink"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-bg transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {loading ? "Creating project..." : "Create project →"}
          </button>
        </div>
      </form>
    </div>
  );
}

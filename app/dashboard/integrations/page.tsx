"use client";

import { useEffect, useState } from "react";
import { vaultFetch } from "../../lib/api";

export default function IntegrationsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [cliOutput, setCliOutput] = useState<string[]>([
    "# Select a project above and click a CLI command to execute against your live vault.",
  ]);
  const [runningCmd, setRunningCmd] = useState(false);

  useEffect(() => {
    vaultFetch("/dashboard/").then((res) => {
      const list = res.projects || [];
      setProjects(list);
      if (list.length > 0) {
        setSelectedProject(list[0].slug);
        const envStr = (list[0].environments || [])
          .map(
            (e: any) =>
              `${e.slug} (${e.current_revision} · ${e.variable_count} vars)`
          )
          .join("   ");
        setCliOutput([
          `$ vault env list --project ${list[0].slug}`,
          envStr || "No environments configured yet.",
        ]);
      }
    });
  }, []);

  const runLiveCliCommand = async (cmdType: string) => {
    if (!selectedProject) {
      setCliOutput([
        "! Create a project first to run live CLI commands against your vault.",
      ]);
      return;
    }
    setRunningCmd(true);
    try {
      if (cmdType === "pull") {
        const res = await vaultFetch(
          `/projects/${selectedProject}/environments/development/?reveal=true`
        );
        const lines = (res.variables || []).map(
          (v: any) => `${v.key}=${v.value}`
        );
        setCliOutput([
          `$ vault pull development --project ${selectedProject}`,
          `✓ Authenticated against Django REST API (http://localhost:8000/api/v1)`,
          `✓ Decrypted ${lines.length} variable(s) from ${selectedProject}/development (${res.environment.current_revision}):`,
          ...(lines.length > 0
            ? lines
            : ["# (0 variables in development environment)"]),
        ]);
      } else if (cmdType === "status") {
        const res = await vaultFetch(`/projects/${selectedProject}/`);
        const envSummary = (res.environments || []).map(
          (e: any) =>
            `  • ${e.slug.padEnd(12)} ${e.current_revision} (${
              e.variable_count
            } encrypted keys) [${e.effective_permission.write_mode}]`
        );
        setCliOutput([
          `$ vault status --project ${selectedProject}`,
          `Project: ${res.project.name} (${res.project.framework})`,
          `Active actor: @${res.actor.handle}`,
          ...envSummary,
        ]);
      }
    } catch (err: any) {
      setCliOutput([`! Error: ${err.message}`]);
    } finally {
      setRunningCmd(false);
    }
  };

  const targetProj = selectedProject || "<your-project-slug>";

  return (
    <div className="space-y-8">
      <div className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">
          CLI & Deployment Integrations
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          Pull configurations into local development, run processes with injected
          secrets, or integrate with GitHub Actions and Docker.
        </p>
      </div>

      {/* Live Interactive CLI Console Connected to Django Backend */}
      <div className="rounded-lg border border-line bg-bg-2 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">
              Live CLI Executor (Connected to Your Workspace)
            </h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Run real `@vault/cli` commands against your own projects in the
              Django backend.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {projects.length > 0 && (
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="rounded border border-line bg-bg px-2.5 py-1 font-mono text-xs text-ink"
              >
                {projects.map((p: any) => (
                  <option key={p.id} value={p.slug}>
                    {p.slug}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={runningCmd}
              onClick={() => runLiveCliCommand("status")}
              className="rounded border border-line bg-surface px-3 py-1 font-mono text-xs text-ink hover:border-accent"
            >
              Run `vault status`
            </button>
            <button
              type="button"
              disabled={runningCmd}
              onClick={() => runLiveCliCommand("pull")}
              className="rounded border border-line bg-surface px-3 py-1 font-mono text-xs text-ok hover:border-ok"
            >
              Run `vault pull development`
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-md border border-line bg-bg p-4 font-mono text-xs leading-6">
          {cliOutput.map((line, i) => (
            <div
              key={i}
              className={
                line.startsWith("$")
                  ? "text-accent"
                  : line.startsWith("+") || line.startsWith("✓")
                  ? "text-ok"
                  : line.startsWith("~")
                  ? "text-warn"
                  : "text-ink"
              }
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      {/* CLI Reference Commands & CI/CD Snippets */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-lg border border-line bg-bg-2 p-5">
          <h3 className="text-sm font-semibold">@vault/cli Command Reference</h3>
          <pre className="overflow-x-auto rounded border border-line bg-bg p-4 font-mono text-xs leading-6 text-ink">
            {`# Run the local CLI binary against Django (port 8000)
node cli/vault.mjs login
node cli/vault.mjs env list ${targetProj}
node cli/vault.mjs pull ${targetProj} development
node cli/vault.mjs push ${targetProj} development KEY=VALUE`}
          </pre>
        </div>

        <div className="space-y-4 rounded-lg border border-line bg-bg-2 p-5">
          <h3 className="text-sm font-semibold">
            GitHub Actions & Docker Integration
          </h3>
          <pre className="overflow-x-auto rounded border border-line bg-bg p-4 font-mono text-xs leading-6 text-ink">
            {`# .github/workflows/deploy.yml
- name: Pull authorized production secrets from .vault
  env:
    VAULT_TOKEN: \${{ secrets.VAULT_MACHINE_IDENTITY }}
  run: |
    npx @vault/cli pull production --project ${targetProj}
    npx @vault/cli run --env production -- npm run start`}
          </pre>
        </div>
      </div>
    </div>
  );
}

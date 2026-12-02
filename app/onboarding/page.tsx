"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "../components/Logo";
import { vaultFetch } from "../lib/api";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceSlug, setWorkspaceSlug] = useState("");
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [framework, setFramework] = useState("");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [selectedEnvs, setSelectedEnvs] = useState<string[]>([
    "development",
    "staging",
    "production",
  ]);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    vaultFetch("/auth/session/")
      .then((res) => {
        if (res.workspace?.name) setWorkspaceName(res.workspace.name);
        if (res.workspace?.slug) setWorkspaceSlug(res.workspace.slug);
      })
      .catch(() => {});
  }, []);

  const toggleEnv = (env: string) => {
    setSelectedEnvs((prev) =>
      prev.includes(env) ? prev.filter((e) => e !== env) : [...prev, env]
    );
  };

  const handleFinishSetup = async () => {
    setLoading(true);
    try {
      const res = await vaultFetch<{ project_slug: string }>(
        "/onboarding/complete/",
        {
          method: "POST",
          body: JSON.stringify({
            workspace_name: workspaceName,
            workspace_slug: workspaceSlug,
            project_name: projectName,
            description,
            framework,
            repository_url: repositoryUrl,
            environments:
              selectedEnvs.length > 0
                ? selectedEnvs
                : ["development", "staging", "production"],
          }),
        }
      );
      setCreatedSlug(res.project_slug);
      setStep(5);
    } catch {
      setStep(5);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-bg px-4 py-8 text-ink">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-2 font-mono text-xs text-ink-2">
          <span>Step {step} of 5</span>
          <Link
            href="/dashboard"
            className="ml-3 rounded border border-line px-2.5 py-1 text-ink-2 hover:border-ink-2 hover:text-ink"
          >
            Skip to dashboard →
          </Link>
        </div>
      </div>

      <div className="mx-auto my-10 w-full max-w-xl">
        {/* Progress bar */}
        <div className="mb-6 grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((s) => (
            <div
              key={s}
              className={`h-1 rounded-full ${
                s <= step ? "bg-accent" : "bg-line"
              }`}
            />
          ))}
        </div>

        <div className="rounded-lg border border-line bg-bg-2 p-6 shadow-sm sm:p-8">
          {step === 1 && (
            <div>
              <span className="font-mono text-xs text-accent">
                01 · Welcome
              </span>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                Let&apos;s secure your environment.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                In under a minute, you&apos;ll configure your workspace, create
                your first encrypted project, and set up immutable version
                control across development, staging, and production.
              </p>
              <div className="mt-6 space-y-2.5 rounded-md border border-line bg-bg p-4 font-mono text-xs">
                <div className="flex items-center gap-2 text-ok">
                  <span>✓</span>
                  <span>AES-256-GCM envelope encryption enabled</span>
                </div>
                <div className="flex items-center gap-2 text-ok">
                  <span>✓</span>
                  <span>Every save creates an immutable revision (v1 → vN)</span>
                </div>
                <div className="flex items-center gap-2 text-ok">
                  <span>✓</span>
                  <span>
                    Invite teammates anytime with Direct Edit or Owner Approval
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-6 w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg hover:bg-accent-hover"
              >
                Begin setup →
              </button>
            </div>
          )}

          {step === 2 && (
            <div>
              <span className="font-mono text-xs text-accent">
                02 · Workspace
              </span>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                Create your workspace
              </h1>
              <p className="mt-1.5 text-sm text-ink-2">
                Your personal workspace holds your projects, audit logs, and
                collaborators.
              </p>
              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink-2">
                    Workspace name
                  </label>
                  <input
                    type="text"
                    value={workspaceName}
                    onChange={(e) => {
                      setWorkspaceName(e.target.value);
                      setWorkspaceSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, "")
                      );
                    }}
                    className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-2">
                    Workspace slug
                  </label>
                  <input
                    type="text"
                    value={workspaceSlug}
                    onChange={(e) => setWorkspaceSlug(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-md border border-line px-4 py-2 text-sm text-ink-2 hover:text-ink"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-bg hover:bg-accent-hover"
                >
                  Continue →
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <span className="font-mono text-xs text-accent">
                03 · First Project
              </span>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                Create your first project
              </h1>
              <p className="mt-1.5 text-sm text-ink-2">
                Each project groups environments and version history for an
                application or service.
              </p>
              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink-2">
                    Project name *
                  </label>
                  <input
                    type="text"
                    required
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. my-backend-api"
                    className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-2">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What does this project do?"
                    className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-ink-2">
                      Framework (optional)
                    </label>
                    <input
                      type="text"
                      value={framework}
                      onChange={(e) => setFramework(e.target.value)}
                      placeholder="e.g. Django, Next.js, Node"
                      className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-2">
                      Repository URL (optional)
                    </label>
                    <input
                      type="text"
                      value={repositoryUrl}
                      onChange={(e) => setRepositoryUrl(e.target.value)}
                      placeholder="https://github.com/you/repo"
                      className="mt-1.5 w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="mt-6 flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-md border border-line px-4 py-2 text-sm text-ink-2 hover:text-ink"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-bg hover:bg-accent-hover"
                >
                  Continue →
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <span className="font-mono text-xs text-accent">
                04 · Environments
              </span>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                Select initial environments
              </h1>
              <p className="mt-1.5 text-sm text-ink-2">
                Each environment maintains its own encrypted keys, access policy,
                and immutable revision stream.
              </p>

              <div className="mt-5 space-y-2.5">
                {[
                  {
                    slug: "development",
                    title: "Development",
                    desc: "Local dev configuration — direct edits enabled for collaborators",
                  },
                  {
                    slug: "staging",
                    title: "Staging",
                    desc: "Pre-production testing and integration environment",
                  },
                  {
                    slug: "production",
                    title: "Production",
                    desc: "Live deployment secrets — owner approval protection enabled",
                  },
                ].map((e) => {
                  const checked = selectedEnvs.includes(e.slug);
                  return (
                    <button
                      key={e.slug}
                      type="button"
                      onClick={() => toggleEnv(e.slug)}
                      className={`flex w-full items-start justify-between rounded-md border p-3.5 text-left transition-colors ${
                        checked
                          ? "border-accent bg-surface"
                          : "border-line bg-bg hover:border-ink-2"
                      }`}
                    >
                      <div>
                        <div className="font-mono text-sm font-medium text-ink">
                          {e.title}
                        </div>
                        <div className="mt-0.5 text-xs text-ink-2">{e.desc}</div>
                      </div>
                      <span
                        className={`font-mono text-xs ${
                          checked ? "text-accent" : "text-ink-2"
                        }`}
                      >
                        {checked ? "✓ Selected" : "Select"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="rounded-md border border-line px-4 py-2 text-sm text-ink-2 hover:text-ink"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleFinishSetup}
                  className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-bg hover:bg-accent-hover disabled:opacity-50"
                >
                  {loading ? "Encrypting vault..." : "Create project & vault →"}
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div>
              <span className="font-mono text-xs text-ok">05 · Ready</span>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                Your vault is ready.
              </h1>
              <p className="mt-1.5 text-sm text-ink-2">
                Connect your local project repository using the CLI, or jump
                straight into the web dashboard.
              </p>

              <div className="mt-5 rounded-md border border-line bg-bg p-4 font-mono text-xs leading-6">
                <div>
                  <span className="text-accent">$ </span>npm install -g
                  @vault/cli
                </div>
                <div>
                  <span className="text-accent">$ </span>vault login
                </div>
                <div>
                  <span className="text-accent">$ </span>vault init --project{" "}
                  {createdSlug || projectName}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      createdSlug
                        ? `/dashboard/projects/${createdSlug}`
                        : "/dashboard"
                    )
                  }
                  className="flex-1 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg hover:bg-accent-hover"
                >
                  Open project in dashboard →
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/dashboard")}
                  className="rounded-md border border-line px-4 py-2.5 text-sm text-ink-2 hover:text-ink"
                >
                  Skip CLI setup
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl text-center font-mono text-xs text-ink-2">
        .vault Onboarding
      </div>
    </div>
  );
}

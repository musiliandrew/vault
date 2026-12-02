import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";

export const metadata: Metadata = {
  title: "Product — .vault",
  description:
    "Explore .vault's encrypted secret storage, immutable version history, environment separation, folders, and collaborative approval workflows.",
};

const features = [
  {
    title: "Secure secret storage",
    body: "Encrypt sensitive environment variables at rest.",
    meta: "AES-256-GCM",
  },
  {
    title: "Version history",
    body: "Every save creates a revision. Compare changes and roll back whenever necessary.",
    meta: "v1 → v12",
  },
  {
    title: "Environment separation",
    body: "Organize development, staging, production, custom environments, and nested project folders.",
    meta: "dev | staging | prod",
  },
  {
    title: "CLI integration",
    body: "Pull configurations into local development and deployment workflows.",
    meta: "vault pull",
  },
  {
    title: "Access control",
    body: "Manage project membership and environment-level permissions.",
    meta: "direct edit | owner approval",
  },
  {
    title: "Audit history",
    body: "Track configuration changes and access events.",
    meta: "who, what, when",
  },
];

const steps = [
  {
    n: "01",
    title: "Create a project",
    body: "Connect your application to .vault.",
  },
  {
    n: "02",
    title: "Add your environments",
    body: "Configure development, staging and production.",
  },
  {
    n: "03",
    title: "Ship with confidence",
    body: "Retrieve authorized secrets and roll back configuration changes when needed.",
  },
];

export default function ProductPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <Nav />
      <main className="flex-1">
        {/* Core Features */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-accent">
                Core Platform
              </p>
              <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">
                Everything your .env needs. Nothing it doesn&apos;t.
              </h1>
            </div>
            <p className="max-w-md text-sm text-ink-2">
              Built for independent developers, startup founders, and small
              engineering teams who outgrew pasting secrets into chat.
            </p>
          </div>

          <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="flex flex-col justify-between bg-bg p-6 transition-colors hover:bg-bg-2/70"
              >
                <div>
                  <h2 className="text-base font-medium text-ink">{f.title}</h2>
                  <p className="mt-2 text-sm text-ink-2">{f.body}</p>
                </div>
                <p className="mt-6 font-mono text-xs text-accent">{f.meta}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="border-t border-line bg-bg-2">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              Workflow
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              How it works
            </h2>
            <ol className="mt-12 grid gap-8 md:grid-cols-3">
              {steps.map((s) => (
                <li
                  key={s.n}
                  className="rounded-lg border border-line bg-bg p-6"
                >
                  <span className="font-mono text-sm font-semibold text-accent">
                    {s.n}
                  </span>
                  <h3 className="mt-3 text-lg font-medium text-ink">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-sm text-ink-2">{s.body}</p>
                </li>
              ))}
            </ol>

            {/* Collaborative highlight banner */}
            <div className="mt-10 grid gap-6 rounded-lg border border-line bg-surface p-6 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <div className="inline-flex items-center gap-2 font-mono text-xs text-accent">
                  <span>Solo to Collaborative</span>
                </div>
                <h3 className="mt-2 text-lg font-medium text-ink">
                  Start alone. Invite a teammate when you&apos;re ready—on your
                  rules.
                </h3>
                <p className="mt-2 text-sm text-ink-2">
                  When you invite someone to your project, you decide how they
                  work on each environment: let them edit{" "}
                  <code className="rounded bg-bg px-1.5 py-0.5 font-mono text-xs text-ink">
                    development
                  </code>{" "}
                  freely with zero friction, while requiring your explicit
                  approval before their changes publish a new revision to{" "}
                  <code className="rounded bg-bg px-1.5 py-0.5 font-mono text-xs text-ink">
                    production
                  </code>
                  .
                </p>
              </div>
              <div className="rounded-md border border-line bg-bg p-4 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-line pb-2 text-ink-2">
                  <span>quantiq-api · collaborator rules</span>
                  <span className="text-accent">Owner: alex</span>
                </div>
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-ink">maya → development</span>
                    <span className="rounded bg-ok/15 px-2 py-0.5 text-[11px] text-ok">
                      Direct edit (no approval)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink">maya → staging</span>
                    <span className="rounded bg-ok/15 px-2 py-0.5 text-[11px] text-ok">
                      Direct edit (no approval)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink">maya → production</span>
                    <span className="rounded bg-warn/15 px-2 py-0.5 text-[11px] text-warn">
                      Requires owner approval
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-accent-hover"
              >
                Start building — it&apos;s free
              </Link>
              <Link
                href="/docs"
                className="rounded-md border border-line bg-bg px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink-2"
              >
                Read CLI documentation →
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

import { Nav } from "./components/Nav";
import { Logo } from "./components/Logo";
import { AppMockup } from "./components/AppMockup";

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
    body: "Organize development, staging, production and custom environments.",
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

const securityItems = [
  {
    title: "Authenticated encryption",
    meta: "AES-256-GCM",
    body: "Every secret value is encrypted with AES-256-GCM using unique 12-byte random nonces and authenticated additional data (AAD) bound to its project, environment, and key identity.",
  },
  {
    title: "Envelope encryption",
    meta: "DEK + KEK",
    body: "Secrets are encrypted with per-secret or per-snapshot Data Encryption Keys (DEKs), which are wrapped by separate Key Encryption Keys (KEKs). Plaintext never sits in database columns.",
  },
  {
    title: "KMS-backed key management",
    meta: "Key Versioning",
    body: "Root encryption keys stay inside managed KMS infrastructure with explicit key version tracking, key rotation, and envelope rewrapping without exposing master keys in application code.",
  },
  {
    title: "Strict access controls",
    meta: "Direct or Approval",
    body: "Start solo, invite collaborators, and control access per environment. Choose whether a teammate can push changes directly or requires your explicit approval before a new revision goes live.",
  },
  {
    title: "Secret masking",
    meta: "HMAC-SHA-256 Diffs",
    body: "Values remain masked across tables, revision comparisons, and logs by default. Keyed HMAC-SHA-256 fingerprints let you verify whether secrets changed between environments without decrypting them.",
  },
  {
    title: "Audit trails",
    meta: "Immutable Event Log",
    body: "Every secret reveal, update, revision publish, rollback, environment export, and permission change is recorded with actor, timestamp, and metadata—never secret values.",
  },
  {
    title: "Secure machine authentication",
    meta: "Scoped Identities",
    body: "Deployments and CI/CD pipelines authenticate with scoped, expirable machine tokens locked to a single project and environment rather than workspace-wide credentials.",
  },
];

const freePlanFeatures = [
  "Unlimited personal projects, subject to reasonable abuse protections",
  "Development, staging and production environments",
  "Immutable version history & side-by-side diffs",
  "Full CLI access (@vault/cli)",
  "AES-256-GCM encrypted secret storage",
  "Manual configuration rollback",
  "Personal account & collaborator sharing",
];

const teamPlanFeatures = [
  "Shared team workspaces",
  "Granular environment-level permissions",
  "Owner approval workflows for production changes",
  "Extended audit log retention",
  "Multi-developer team collaboration & drift detection",
  "Advanced CI/CD & deployment integrations",
];

const footerLinks = [
  { label: "Product", href: "#product" },
  { label: "Documentation", href: "#cli" },
  { label: "Security", href: "#security" },
  { label: "GitHub", href: "https://github.com" },
  { label: "Changelog", href: "#product" },
  { label: "Terms", href: "#security" },
  { label: "Privacy", href: "#security" },
];

function Cmd({ children }: { children: string }) {
  return (
    <div>
      <span className="select-none text-accent">$ </span>
      <span className="text-ink">{children}</span>
    </div>
  );
}

function Out({ children }: { children: React.ReactNode }) {
  return <div className="pl-3.5 text-ink-2">{children}</div>;
}

export default function Home() {
  return (
    <div id="top" className="min-h-screen bg-bg text-ink">
      <Nav />
      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-bg-2 px-3 py-1 font-mono text-xs text-ink-2">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span>Environment variable versioning & secrets platform</span>
          </div>

          <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[1.06] tracking-tight sm:text-6xl">
            Secrets deserve version&nbsp;control.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-ink-2">
            Store, version, and deploy your environment variables securely. One
            vault for every project, every environment, and every deployment.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="/register"
              className="rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-[#a3b1ff]"
            >
              Start building — it&apos;s free
            </a>
            <a
              href="/dashboard"
              className="rounded-md border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent"
            >
              Open live dashboard →
            </a>
            <a
              href="#cli"
              className="rounded-md border border-line bg-bg-2 px-4 py-2.5 text-sm font-medium text-ink-2 transition-colors hover:border-ink-2 hover:text-ink"
            >
              Explore documentation
            </a>
          </div>
          <p className="mt-4 text-sm text-ink-2">
            No credit card. No complicated setup. Just better secrets
            management.
          </p>

          <div className="mt-12">
            <AppMockup />
          </div>
        </section>

        {/* Features */}
        <section
          id="product"
          className="mx-auto max-w-6xl px-4 py-20 sm:px-6"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-accent">
                Core Platform
              </p>
              <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
                Everything your .env needs. Nothing it doesn&apos;t.
              </h2>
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
                  <h3 className="text-base font-medium text-ink">{f.title}</h3>
                  <p className="mt-2 text-sm text-ink-2">{f.body}</p>
                </div>
                <p className="mt-6 font-mono text-xs text-accent">{f.meta}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-line bg-bg-2">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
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
                  <span className="text-accent">Owner: andrew</span>
                </div>
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-ink">kofi → development</span>
                    <span className="rounded bg-ok/15 px-2 py-0.5 text-[11px] text-ok">
                      Direct edit (no approval)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink">kofi → staging</span>
                    <span className="rounded bg-ok/15 px-2 py-0.5 text-[11px] text-ok">
                      Direct edit (no approval)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink">kofi → production</span>
                    <span className="rounded bg-warn/15 px-2 py-0.5 text-[11px] text-warn">
                      Requires Andrew&apos;s approval
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Developer Workflow / CLI */}
        <section
          id="cli"
          className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:items-center"
        >
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              CLI & Dashboard Parity
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Use the dashboard. Or never leave your terminal.
            </h2>
            <p className="mt-5 max-w-md text-ink-2">
              Developers can use <span className="font-mono text-ink">.vault</span>{" "}
              through both the web dashboard and the CLI. Pull authorized
              configurations into local development, inspect diffs against
              production, and roll back revisions in seconds.
            </p>
            <ul className="mt-6 space-y-2.5 font-mono text-xs text-ink-2">
              <li className="flex items-center gap-2">
                <span className="text-ok">✓</span>
                <span>Scoped credentials with expiration & instant revocation</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-ok">✓</span>
                <span>Inject secrets at runtime with `vault run -- npm start`</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-ok">✓</span>
                <span>Works with GitHub Actions, Docker, and local workflows</span>
              </li>
            </ul>
          </div>

          <div className="overflow-hidden rounded-lg border border-line bg-bg-2 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.8)]">
            <div className="flex items-center justify-between border-b border-line bg-bg px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="ml-2 font-mono text-xs text-ink-2">
                  ~/quantiq-api
                </span>
              </div>
              <span className="font-mono text-[11px] text-ink-2">@vault/cli</span>
            </div>
            <div className="space-y-1.5 overflow-x-auto p-5 font-mono text-[13px] leading-6">
              <Cmd>npm install -g @vault/cli</Cmd>
              <Cmd>vault login</Cmd>
              <Out>
                <span className="text-ok">✓</span> Authenticated as andrew
                (personal workspace)
              </Out>
              <Cmd>vault init</Cmd>
              <Out>
                <span className="text-ok">✓</span> Linked repository to
                quantiq-api
              </Out>
              <Cmd>vault env list</Cmd>
              <Out>development (v34)   staging (v19)   production (v12)</Out>
              <Cmd>vault pull development</Cmd>
              <Out>
                <span className="text-ok">✓</span> Pulled development@v34 →
                .env (14 variables)
              </Out>
              <Cmd>vault diff production</Cmd>
              <Out>
                <span className="text-ok">+ REDIS_URL</span>
              </Out>
              <Out>
                <span className="text-warn">~ DATABASE_POOL_SIZE: changed</span>
              </Out>
              <Cmd>vault rollback production v11</Cmd>
              <Out>
                <span className="text-ok">✓</span> Rolled back production to v11
                snapshot → published v13
              </Out>
              <div>
                <span className="select-none text-accent">$ </span>
                <span className="cursor inline-block h-4 w-2 translate-y-0.5 bg-ink" />
              </div>
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section id="security" className="border-t border-line bg-bg-2">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              Security Architecture
            </p>
            <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Your secrets stay secret.
            </h2>
            <p className="mt-4 max-w-2xl text-ink-2">
              Security by architecture, not marketing. Every variable is
              protected with KMS-backed envelope encryption, strict tenant
              isolation, and immutable audit trails.
            </p>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {securityItems.map((s) => (
                <div
                  key={s.title}
                  className="flex flex-col justify-between rounded-lg border border-line bg-bg p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-medium text-ink">{s.title}</h3>
                      <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-accent">
                        {s.meta}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-ink-2">
                      {s.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="border-t border-line bg-bg">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              Pricing
            </p>
            <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Developer tools should be accessible.
            </h2>
            <p className="mt-4 max-w-2xl text-ink-2">
              Free for individual developers without artificial barriers that
              make day-to-day engineering frustrating.
            </p>

            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              {/* Free Developer Plan */}
              <div className="flex flex-col justify-between rounded-lg border border-accent/50 bg-surface p-8">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold text-ink">
                      Free Developer Plan
                    </h3>
                    <span className="rounded bg-accent/15 px-2.5 py-1 font-mono text-xs text-accent">
                      Available now
                    </span>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-4xl font-semibold text-ink">
                      $0
                    </span>
                    <span className="text-sm text-ink-2">
                      / forever for individual developers
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-ink-2">
                    Everything you need to store, version, compare, and deploy
                    environment configurations across your projects.
                  </p>

                  <ul className="mt-6 space-y-2.5 text-sm">
                    {freePlanFeatures.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="mt-0.5 font-mono text-xs text-ok">
                          ✓
                        </span>
                        <span className="text-ink">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-4">
                  <a
                    href="#top"
                    className="inline-block w-full rounded-md bg-accent px-4 py-2.5 text-center text-sm font-medium text-bg transition-colors hover:bg-[#a3b1ff]"
                  >
                    Start building — it&apos;s free
                  </a>
                </div>
              </div>

              {/* Future Team Plan */}
              <div className="flex flex-col justify-between rounded-lg border border-line bg-bg-2 p-8">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold text-ink">
                      Team Plan
                    </h3>
                    <span className="rounded border border-line bg-bg px-2.5 py-1 font-mono text-xs text-ink-2">
                      For growing teams
                    </span>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-semibold text-ink">
                      Team Workspaces & Governance
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-ink-2">
                    Built for software agencies, startups, and engineering teams
                    managing shared production infrastructure.
                  </p>

                  <ul className="mt-6 space-y-2.5 text-sm">
                    {teamPlanFeatures.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="mt-0.5 font-mono text-xs text-accent">
                          ●
                        </span>
                        <span className="text-ink-2">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-4">
                  <a
                    href="#cli"
                    className="inline-block w-full rounded-md border border-line bg-bg px-4 py-2.5 text-center text-sm font-medium text-ink transition-colors hover:border-ink-2"
                  >
                    Explore team workflow
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-line bg-bg-2">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <Logo size={16} />
            <span className="text-sm text-ink-2">
              Secrets deserve version control.
            </span>
          </div>
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-2">
            {footerLinks.map((item) => (
              <li key={item.label}>
                <a
                  href={item.href}
                  className="transition-colors hover:text-ink"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}

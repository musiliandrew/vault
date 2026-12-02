import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";

export const metadata: Metadata = {
  title: "Documentation — .vault",
  description:
    "CLI documentation, quickstart commands, folder paths, and CI/CD integration guides for .vault.",
};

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

const cliCommands = [
  {
    cmd: "vault login <email_or_handle> <password>",
    desc: "Authenticate with .vault and persist a scoped session token locally.",
  },
  {
    cmd: "vault env list <project>",
    desc: "Inspect all environments, nested folders, current revisions, and write modes.",
  },
  {
    cmd: "vault pull <project> <environment>",
    desc: "Decrypt and pull authorized environment variables (or target a folder via <project>/<folder>).",
  },
  {
    cmd: "vault push <project> <environment> KEY=VALUE",
    desc: "Publish a new immutable revision directly or open an approval proposal for production.",
  },
  {
    cmd: "vault diff <project> <environment> <baseRev> <targetRev>",
    desc: "Compare any two revisions using zero-plaintext HMAC-SHA-256 fingerprints.",
  },
  {
    cmd: "vault rollback <project> <environment> <targetRev>",
    desc: "Restore a historical snapshot non-destructively by minting a new revision (vN+1).",
  },
];

export default function DocumentationPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <Nav />
      <main className="flex-1">
        {/* CLI & Dashboard Parity Hero */}
        <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              CLI & Dashboard Parity
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-5xl">
              Use the dashboard. Or never leave your terminal.
            </h1>
            <p className="mt-5 max-w-md text-ink-2">
              Developers can use{" "}
              <span className="font-mono text-ink">.vault</span> through both
              the web dashboard and the CLI. Pull authorized configurations into
              local development, inspect diffs against production, and roll back
              revisions in seconds.
            </p>
            <ul className="mt-6 space-y-2.5 font-mono text-xs text-ink-2">
              <li className="flex items-center gap-2">
                <span className="text-ok">✓</span>
                <span>
                  Scoped credentials with expiration & instant revocation
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-ok">✓</span>
                <span>
                  Inject secrets at runtime with `vault run -- npm start`
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-ok">✓</span>
                <span>
                  Works with GitHub Actions, Docker, and local workflows
                </span>
              </li>
            </ul>
          </div>

          <div className="overflow-hidden rounded-lg border border-line bg-bg-2 shadow-[0_18px_44px_-18px_rgba(15,23,42,0.14)]">
            <div className="flex items-center justify-between border-b border-line bg-bg px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="ml-2 font-mono text-xs text-ink-2">
                  ~/quantiq-api
                </span>
              </div>
              <span className="font-mono text-[11px] text-ink-2">
                @vault/cli
              </span>
            </div>
            <div className="space-y-1.5 overflow-x-auto p-5 font-mono text-[13px] leading-6">
              <Cmd>npm install -g @vault/cli</Cmd>
              <Cmd>vault login</Cmd>
              <Out>
                <span className="text-ok">✓</span> Authenticated as alex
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

        {/* Command Reference */}
        <section className="border-t border-line bg-bg-2">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              Command Reference
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Core `@vault/cli` commands
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {cliCommands.map((item) => (
                <div
                  key={item.cmd}
                  className="rounded-lg border border-line bg-bg p-5"
                >
                  <code className="block font-mono text-xs font-medium text-accent">
                    $ {item.cmd}
                  </code>
                  <p className="mt-2 text-sm text-ink-2">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-accent-hover"
              >
                Create free account
              </Link>
              <Link
                href="/security"
                className="rounded-md border border-line bg-bg px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink-2"
              >
                Inspect security architecture →
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

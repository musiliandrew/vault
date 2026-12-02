import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";

export const metadata: Metadata = {
  title: "Security — .vault",
  description:
    "AES-256-GCM envelope encryption, KMS-backed key versioning, AAD context binding, HMAC-SHA-256 diffs, and immutable audit trails.",
};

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

export default function SecurityPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <Nav />
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <p className="font-mono text-xs uppercase tracking-wider text-accent">
            Security Architecture
          </p>
          <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">
            Your secrets stay secret.
          </h1>
          <p className="mt-4 max-w-2xl text-ink-2">
            Security by architecture, not marketing. Every variable is protected
            with KMS-backed envelope encryption, strict tenant isolation, and
            immutable audit trails.
          </p>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {securityItems.map((s) => (
              <div
                key={s.title}
                className="flex flex-col justify-between rounded-lg border border-line bg-bg-2 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-medium text-ink">{s.title}</h2>
                    <span className="rounded border border-line bg-bg px-2 py-0.5 font-mono text-[10px] text-accent">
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

          <div className="mt-12 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-accent-hover"
            >
              Start building — it&apos;s free
            </Link>
            <Link
              href="/pricing"
              className="rounded-md border border-line bg-bg-2 px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink-2"
            >
              View pricing →
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

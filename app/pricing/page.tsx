import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";

export const metadata: Metadata = {
  title: "Pricing — .vault",
  description:
    "Free forever for individual developers, with team workspaces and governance for growing engineering teams.",
};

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

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <Nav />
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <p className="font-mono text-xs uppercase tracking-wider text-accent">
            Pricing
          </p>
          <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">
            Developer tools should be accessible.
          </h1>
          <p className="mt-4 max-w-2xl text-ink-2">
            Free for individual developers without artificial barriers that make
            day-to-day engineering frustrating.
          </p>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            {/* Free Developer Plan */}
            <div className="flex flex-col justify-between rounded-lg border border-accent/40 bg-bg-2 p-8 shadow-[0_12px_32px_-16px_rgba(79,70,229,0.18)]">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-ink">
                    Free Developer Plan
                  </h2>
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
                <Link
                  href="/register"
                  className="inline-block w-full rounded-md bg-accent px-4 py-2.5 text-center text-sm font-medium text-bg transition-colors hover:bg-accent-hover"
                >
                  Start building — it&apos;s free
                </Link>
              </div>
            </div>

            {/* Future Team Plan */}
            <div className="flex flex-col justify-between rounded-lg border border-line bg-bg-2 p-8">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-ink">Team Plan</h2>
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
                <Link
                  href="/product"
                  className="inline-block w-full rounded-md border border-line bg-bg px-4 py-2.5 text-center text-sm font-medium text-ink transition-colors hover:border-ink-2"
                >
                  Explore team workflow
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

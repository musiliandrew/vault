"use client";

export default function BillingPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Plan & Billing
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          .vault is free for individual developers with no artificial barriers.
        </p>
      </div>

      <div className="rounded-lg border border-accent/50 bg-surface p-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="rounded bg-accent/15 px-2 py-0.5 font-mono text-xs text-accent">
              Current Plan
            </span>
            <h2 className="mt-2 text-xl font-semibold">
              Free Developer Plan ($0 / month)
            </h2>
          </div>
          <span className="font-mono text-sm text-ok">● Active</span>
        </div>
        <ul className="mt-4 space-y-2 text-xs text-ink-2">
          <li>✓ Unlimited personal projects</li>
          <li>✓ Development, staging, and production environments</li>
          <li>✓ Immutable revision history, diffs & non-destructive rollbacks</li>
          <li>✓ Collaborator sharing with Direct Edit or Owner Approval gates</li>
          <li>✓ Full `@vault/cli` & Django REST API access</li>
        </ul>
      </div>
    </div>
  );
}

"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "../components/Logo";
import {
  clearAuthSession,
  getActiveActorHandle,
  getSessionToken,
  vaultFetch,
} from "../lib/api";

type NavSection = {
  title: string;
  items: { label: string; href: string; badge?: string }[];
};

const navSections: NavSection[] = [
  {
    title: "OVERVIEW",
    items: [{ label: "Dashboard", href: "/dashboard" }],
  },
  {
    title: "WORKSPACE",
    items: [
      { label: "Projects", href: "/dashboard/projects" },
      { label: "Environments", href: "/dashboard/environments" },
      { label: "Members", href: "/dashboard/members" },
    ],
  },
  {
    title: "DEVELOPER TOOLS",
    items: [
      { label: "CLI & Integrations", href: "/dashboard/integrations" },
      { label: "API Tokens", href: "/dashboard/tokens" },
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      { label: "Security", href: "/dashboard/security" },
      { label: "Settings", href: "/dashboard/settings" },
      { label: "Billing", href: "/dashboard/billing" },
    ],
  },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-bg p-8 font-mono text-xs text-ink-2">
          Loading .vault workspace...
        </div>
      }
    >
      <DashboardLayoutInner>{children}</DashboardLayoutInner>
    </Suspense>
  );
}

function DashboardLayoutInner({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [actorHandle, setActorHandle] = useState("");
  const [actorName, setActorName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("Workspace");
  const [isWorkspaceOwner, setIsWorkspaceOwner] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [projects, setProjects] = useState<any[]>([]);
  const [authChecked, setAuthChecked] = useState(false);

  const refreshSession = async () => {
    const token = getSessionToken();
    const current = getActiveActorHandle();
    if (!token && !current) {
      router.replace("/login");
      return;
    }
    setActorHandle(current);
    try {
      const data = await vaultFetch("/dashboard/");
      if (data.actor?.handle) setActorHandle(data.actor.handle);
      if (data.actor?.name) setActorName(data.actor.name);
      if (data.workspace?.name) setWorkspaceName(data.workspace.name);
      if (typeof data.workspace?.is_owner === "boolean") {
        setIsWorkspaceOwner(data.workspace.is_owner);
      }
      if (typeof data.stats?.pending_approvals === "number") {
        setPendingCount(data.stats.pending_approvals);
      }
      if (Array.isArray(data.projects)) {
        setProjects(data.projects);
      }
      setAuthChecked(true);
    } catch {
      clearAuthSession();
      router.replace("/login");
    }
  };

  const handleLogout = async () => {
    try {
      await vaultFetch("/auth/session/", {
        method: "POST",
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {}
    clearAuthSession();
    router.push("/login");
  };

  useEffect(() => {
    refreshSession();
    const onActorChange = () => refreshSession();
    window.addEventListener("vault-actor-changed", onActorChange);
    return () =>
      window.removeEventListener("vault-actor-changed", onActorChange);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Dynamically generate Command Palette actions from the user's real projects
  const projectCommands = projects.flatMap((p: any) => [
    {
      label: `Open Project: ${p.name}`,
      href: `/dashboard/projects/${p.slug}`,
    },
    {
      label: `Manage Team & Approvals (${p.name})`,
      href: `/dashboard/projects/${p.slug}/members`,
    },
    ...(p.environments || []).map((e: any) => ({
      label: `Open ${p.name} / ${e.slug} (${e.current_revision})`,
      href: `/dashboard/projects/${p.slug}/environments/${e.slug}`,
    })),
    ...(p.folders || []).map((f: any) => ({
      label: `Open Folder ${p.name} / ${f.path} (${f.current_revision})`,
      href: `/dashboard/projects/${p.slug}/environments/${f.env_slug}`,
    })),
  ]);

  const cmdActions = [
    { label: "Go to Dashboard Overview", href: "/dashboard" },
    { label: "Create New Project", href: "/dashboard/projects/new" },
    ...projectCommands,
    { label: "Security Center & KMS Key Rotation", href: "/dashboard/security" },
    { label: "CLI Setup & Integrations", href: "/dashboard/integrations" },
    { label: "API Tokens & Machine Identities", href: "/dashboard/tokens" },
  ].filter((a) => a.label.toLowerCase().includes(cmdQuery.toLowerCase()));

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg font-mono text-xs text-ink-2">
        Verifying .vault session...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-bg text-ink">
      {/* Persistent Left Sidebar */}
      <aside
        className={`flex shrink-0 flex-col justify-between border-r border-line bg-bg-2 transition-all ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div>
          {/* Workspace Switcher & Brand */}
          <div className="flex h-14 items-center justify-between border-b border-line px-3.5">
            {!collapsed ? (
              <Link href="/dashboard" className="flex items-center gap-2 truncate">
                <Logo size={16} />
                <span className="truncate font-mono text-xs text-ink-2">
                  / {workspaceName}
                </span>
              </Link>
            ) : (
              <Link href="/dashboard" className="mx-auto">
                <Logo size={16} markOnly />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink-2 hover:text-ink"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? "»" : "«"}
            </button>
          </div>

          {/* Navigation groups */}
          <nav className="space-y-5 p-3">
            {navSections.map((sec) => (
              <div key={sec.title}>
                {!collapsed && (
                  <p className="px-2.5 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-2">
                    {sec.title}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {sec.items.map((item) => {
                    const active =
                      item.href === "/dashboard"
                        ? pathname === "/dashboard"
                        : pathname.startsWith(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                            active
                              ? "bg-surface font-medium text-ink"
                              : "text-ink-2 hover:bg-surface/60 hover:text-ink"
                          }`}
                        >
                          <span className="truncate">
                            {collapsed ? item.label.slice(0, 2) : item.label}
                          </span>
                          {!collapsed &&
                            item.label === "Projects" &&
                            pendingCount > 0 && (
                              <span className="rounded bg-warn/15 px-1.5 py-0.5 font-mono text-[10px] text-warn">
                                {pendingCount}
                              </span>
                            )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Authenticated User Profile */}
        <div className="border-t border-line p-3">
          {!collapsed ? (
            <div className="space-y-2.5">
              <div className="rounded-md border border-line bg-bg p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent/15 font-mono text-xs font-semibold text-accent">
                      {(actorName || actorHandle || "U")[0]?.toUpperCase()}
                    </span>
                    <div className="truncate">
                      <span className="block truncate text-xs font-medium text-ink">
                        {actorName || actorHandle}
                      </span>
                      <span className="font-mono text-[11px] text-ink-2">
                        @{actorHandle}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      isWorkspaceOwner
                        ? "bg-accent/15 text-accent"
                        : "bg-warn/15 text-warn"
                    }`}
                  >
                    {isWorkspaceOwner ? "Owner" : "Collaborator"}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between px-1 text-xs text-ink-2">
                <Link href="/" className="hover:text-ink">
                  Landing
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="font-mono text-xs text-bad/90 hover:text-bad hover:underline"
                >
                  Sign out →
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <span
                className="grid h-8 w-8 place-items-center rounded-full bg-accent/20 font-mono text-xs font-semibold text-accent"
                title={`Signed in as @${actorHandle}`}
              >
                {(actorHandle || "U")[0]?.toUpperCase()}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/90 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-2 font-mono text-xs text-ink-2">
            <span className="h-2 w-2 rounded-full bg-ok" />
            <span>{workspaceName} · AES-256-GCM KMS Active</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-3 rounded-md border border-line bg-bg-2 px-3 py-1.5 text-xs text-ink-2 transition-colors hover:border-ink-2 hover:text-ink"
            >
              <span>Search or jump to...</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>
            <Link
              href="/dashboard/projects/new"
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
            >
              + New project
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>

      {/* Command Palette (Cmd/Ctrl + K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/35 px-4 pt-24 backdrop-blur-[2px]"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-lg border border-line bg-bg shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-line p-3">
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type a command or search your projects, environments..."
                className="w-full bg-transparent font-mono text-sm text-ink placeholder:text-ink-2 focus:outline-none"
              />
            </div>
            <ul className="max-h-72 divide-y divide-line overflow-y-auto p-1.5">
              {cmdActions.map((act) => (
                <li key={act.href + act.label}>
                  <button
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      router.push(act.href);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-xs text-ink hover:bg-surface"
                  >
                    <span>{act.label}</span>
                    <span className="font-mono text-[11px] text-ink-2">
                      {act.href}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

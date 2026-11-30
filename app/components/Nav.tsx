import { Logo } from "./Logo";

const links = [
  { label: "Product", href: "#product" },
  { label: "Documentation", href: "#cli" },
  { label: "Security", href: "#security" },
  { label: "Pricing", href: "#pricing" },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur-sm">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a href="#top" className="flex items-center">
          <Logo />
        </a>
        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.label}>
              <a
                href={l.href}
                className="rounded-md px-3 py-1.5 text-sm text-ink-2 transition-colors hover:text-ink"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <a
            href="/dashboard"
            className="hidden rounded-md border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink-2 transition-colors hover:border-ink-2 hover:text-ink sm:inline-block"
          >
            Dashboard
          </a>
          <a
            href="/login"
            className="hidden rounded-md px-3 py-1.5 text-sm text-ink-2 transition-colors hover:text-ink sm:inline-block"
          >
            Sign in
          </a>
          <a
            href="/register"
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-bg transition-colors hover:bg-[#a3b1ff]"
          >
            Get started
          </a>
        </div>
      </nav>
    </header>
  );
}

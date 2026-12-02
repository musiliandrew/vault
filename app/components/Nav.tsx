"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";

const links = [
  { label: "Product", href: "/product" },
  { label: "Documentation", href: "/docs" },
  { label: "Security", href: "/security" },
  { label: "Pricing", href: "/pricing" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur-sm">
      <nav className="mx-auto flex h-20 max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center">
          <Logo size={22} />
        </Link>
        <ul className="hidden items-center gap-2 md:flex">
          {links.map((l) => {
            const active = pathname === l.href;
            return (
              <li key={l.label}>
                <Link
                  href={l.href}
                  className={`rounded-md px-4 py-2 text-[15px] transition-colors ${
                    active
                      ? "bg-surface font-medium text-ink"
                      : "text-ink-2 hover:text-ink"
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden rounded-md px-4 py-2 text-[15px] text-ink-2 transition-colors hover:text-ink sm:inline-block"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-accent px-5 py-2.5 text-[15px] font-medium text-bg transition-colors hover:bg-accent-hover"
          >
            Get started
          </Link>
        </div>
      </nav>
    </header>
  );
}

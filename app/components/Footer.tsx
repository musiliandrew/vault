import Link from "next/link";
import { Logo } from "./Logo";

const footerLinks = [
  { label: "Product", href: "/product" },
  { label: "Documentation", href: "/docs" },
  { label: "Security", href: "/security" },
  { label: "Pricing", href: "/pricing" },
  {
    label: "GitHub",
    href: "https://github.com/musiliandrew/vault.git",
    external: true,
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-bg-2">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center">
        <div className="flex items-center gap-4">
          <Link href="/" className="inline-flex items-center">
            <Logo size={16} />
          </Link>
          <span className="text-sm text-ink-2">
            Secrets deserve version control.
          </span>
        </div>
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-2">
          {footerLinks.map((item) => (
            <li key={item.label}>
              {item.external ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-ink"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  href={item.href}
                  className="transition-colors hover:text-ink"
                >
                  {item.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}

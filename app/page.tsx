import Image from "next/image";
import Link from "next/link";
import { Nav } from "./components/Nav";
import { Footer } from "./components/Footer";

export default function Home() {
  return (
    <div id="top" className="flex min-h-screen flex-col bg-bg text-ink">
      <Nav />
      <main className="flex flex-1 items-center">
        {/* Split Hero: Compact Copy + Prominent Dashboard Preview */}
        <section className="mx-auto grid w-full max-w-[1360px] items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.65fr)] lg:gap-8 lg:px-8 lg:py-12">
          <div>
            <h1 className="text-3xl font-semibold leading-[1.08] tracking-tight sm:text-4xl lg:text-[42px]">
              Secrets deserve version&nbsp;control.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-2 sm:text-[15px]">
              Store, version, and deploy your environment variables securely.
              One vault for every project, every environment, and every
              deployment.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link
                href="/register"
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-bg transition-colors hover:bg-accent-hover"
              >
                Start building — it&apos;s free
              </Link>
              <Link
                href="/docs"
                className="rounded-md border border-line bg-bg-2 px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-ink-2"
              >
                Explore documentation
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl">
            <Image
              src="/dashboard-preview-hd.jpg"
              alt=".vault dashboard preview showing encrypted environment variables, owner approval workflow, and immutable version history"
              width={1376}
              height={768}
              unoptimized
              preload
              className="h-auto w-full select-none"
            />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

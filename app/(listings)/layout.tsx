import Link from "next/link";
import { showingExamples } from "@/lib/data/repository";
import { NO_FILTERS, exploreUrl } from "@/lib/search";
import { Logo } from "@/components/ui/logo";

const FOOTER: [title: string, links: [label: string, href: string][]][] = [
  [
    "Programs",
    [
      ["All programs", "/explore"],
      ["Career training", "/career-training"],
      ["Apprenticeships explained", "/apprenticeships"],
      ["Working under 18", "/working-under-18"],
      ["Pre-college", exploreUrl({ ...NO_FILTERS, path: "pre_college" })],
    ],
  ],
  [
    "Cost",
    [
      ["Paying for it", "/paying-for-it"],
      ["Free programs", exploreUrl({ ...NO_FILTERS, cost: "free" })],
    ],
  ],
  [
    "Support",
    [
      ["Report a mistake", "/report"],
      ["Privacy", "/privacy"],
    ],
  ],
];

export default function ListingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line">
        {showingExamples && (
          <p className="bg-notice px-4 py-2 text-center text-sm font-medium text-ink">
            Preview only: these programs are fake examples.
          </p>
        )}
        <nav
          aria-label="Main"
          className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 py-2 sm:px-6 sm:py-3 lg:px-8"
        >
          <Link href="/" className="py-2">
            <Logo />
          </Link>
          <div className="flex gap-x-3 max-sm:text-sm sm:gap-x-7">
            <Link href="/career-training" className="py-2 font-medium underline-offset-4 hover:text-primary hover:underline">
              <span className="max-sm:sr-only">Career </span>
              <span className="max-sm:capitalize">training</span>
            </Link>
            <Link href="/explore" className="py-2 font-medium underline-offset-4 hover:text-primary hover:underline">
              Explore<span className="max-sm:sr-only"> programs</span>
            </Link>
            <Link href="/paying-for-it" className="py-2 font-medium underline-offset-4 hover:text-primary hover:underline">
              Paying for it
            </Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-3xl has-data-wide:max-w-none">{children}</div>
      </main>
      <footer className="mt-12">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[2fr_3fr] lg:px-8">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-muted">
              We help New Jersey teens and young adults find their next step, with
              facts you can check.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {FOOTER.map(([title, links]) => (
              <div key={title}>
                <h2 className="mb-1 text-sm text-muted">{title}</h2>
                <ul>
                  {links.map(([label, href]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="inline-block py-1.5 font-medium underline-offset-4 hover:text-primary hover:underline"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
}

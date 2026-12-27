import Link from "next/link";
import { showingExamples } from "@/lib/data/repository";
import { Logo } from "@/components/ui/logo";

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
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 px-4 py-2"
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <div className="max-w-3xl has-data-wide:max-w-none">{children}</div>
      </main>
      <footer className="mt-12 border-t border-line bg-sunken">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <Logo />
          <p className="mt-3 max-w-md text-muted">
            We help New Jersey teens and young adults find their next step, with
            facts you can check.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-6">
            <FooterLink href="/report">Report a mistake</FooterLink>
            <FooterLink href="/privacy">Privacy</FooterLink>
          </div>
        </div>
      </footer>
    </>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-block py-2 font-medium underline-offset-4 hover:text-primary hover:underline">
      {children}
    </Link>
  );
}

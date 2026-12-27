import Link from "next/link";
import { showingExamples } from "@/lib/data/repository";
import { SITE_NAME } from "@/lib/site";

export default function ListingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        {showingExamples && (
          <p className="bg-amber-200 px-4 py-2 text-center text-sm font-medium text-amber-950">
            Preview only: these programs are fake examples.
          </p>
        )}
        <nav
          aria-label="Main"
          className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-5 px-4 py-2"
        >
          <Link href="/" className="py-2 font-semibold">
            {SITE_NAME}
          </Link>
          <div className="flex gap-x-5">
            <Link href="/trades" className="py-2 underline underline-offset-4">
              Trades
            </Link>
            <Link href="/explore" className="py-2 underline underline-offset-4">
              Explore<span className="max-sm:sr-only"> programs</span>
            </Link>
            <Link href="/paying-for-it" className="py-2 underline underline-offset-4">
              Paying for it
            </Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-6 px-4 py-4">
          <Link href="/how-we-verify" className="inline-block py-2 underline underline-offset-4">
            How we verify
          </Link>
          <Link href="/report" className="inline-block py-2 underline underline-offset-4">
            Report a mistake
          </Link>
          <Link href="/privacy" className="inline-block py-2 underline underline-offset-4">
            Privacy
          </Link>
        </div>
      </footer>
    </>
  );
}

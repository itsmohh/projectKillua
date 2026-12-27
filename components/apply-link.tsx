"use client";

import { APPLY_CLICK_PATH } from "@/lib/apply-clicks";

/** The "How to apply" button. Counts clicks by program, never by visitor. */
export function ApplyLink({
  href,
  slug,
  children,
}: {
  href: string;
  slug: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      // A beacon still arrives after the browser leaves for the other site.
      onClick={() => navigator.sendBeacon?.(APPLY_CLICK_PATH, slug)}
      className="block rounded-lg bg-blue-700 px-6 py-3 text-center font-semibold text-white hover:bg-blue-800 sm:inline-block"
    >
      {children}
    </a>
  );
}

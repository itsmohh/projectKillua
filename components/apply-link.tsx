"use client";

import { recordApplyClick } from "@/lib/analytics";

/** The "How to apply" button. Counts clicks by type of program. */
export function ApplyLink({
  href,
  category,
  children,
}: {
  href: string;
  category: string | null;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={() => recordApplyClick(category)}
      className="block rounded-lg bg-blue-700 px-6 py-3 text-center font-semibold text-white hover:bg-blue-800 sm:inline-block"
    >
      {children}
    </a>
  );
}

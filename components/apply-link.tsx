"use client";

import { APPLY_CLICK_PATH } from "@/lib/apply-clicks";
import { buttonClass } from "@/components/ui/styles";

/** The "How to apply" button. Counts clicks by program, never by visitor. */
export function ApplyLink({
  href,
  slug,
  inline = false,
  children,
}: {
  href: string;
  slug: string;
  /** For a second button lower on the page, in a quieter style. */
  inline?: boolean;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      // A beacon still arrives after the browser leaves for the other site.
      onClick={() => navigator.sendBeacon?.(APPLY_CLICK_PATH, slug)}
      className={
        inline
          ? `${buttonClass("secondary")} w-full sm:w-auto`
          : `${buttonClass()} w-full sm:w-auto lg:w-full`
      }
    >
      {children}
    </a>
  );
}

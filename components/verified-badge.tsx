import type { Verified } from "@/lib/verified";

const STYLES: Record<Verified["level"], string> = {
  fresh: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
  aging: "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
  stale: "bg-amber-200 text-amber-950 dark:bg-amber-950 dark:text-amber-200",
};

/** The words carry the meaning. The color and check mark only repeat it. */
export function VerifiedBadge({ verified }: { verified: Verified }) {
  return (
    <span
      className={`inline-flex items-baseline gap-1.5 rounded-lg px-2.5 py-1 text-sm font-medium ${STYLES[verified.level]}`}
    >
      {verified.level === "fresh" && (
        <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3 shrink-0">
          <path d="M1.5 6.5 4.5 9.5 10.5 2.5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      )}
      {verified.label}
    </span>
  );
}

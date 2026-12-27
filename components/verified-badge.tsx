import { BadgeCheck, Clock } from "lucide-react";
import type { Verified } from "@/lib/verified";

const STYLES: Record<Verified["level"], string> = {
  fresh: "bg-good text-on-good",
  aging: "bg-sunken",
  stale: "bg-earn text-ink",
};

/** The words carry the meaning. The color and icon only repeat it. */
export function VerifiedBadge({
  verified,
  small = false,
  quiet = small,
}: {
  verified: Verified;
  /** Shorter words, for cards. */
  small?: boolean;
  /** Plain text while the check is recent, and a badge once it's old. */
  quiet?: boolean;
}) {
  const Icon = verified.level === "fresh" ? BadgeCheck : Clock;
  if (quiet && verified.level === "fresh") {
    return (
      <span className="inline-flex items-center gap-1 text-sm text-muted">
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {small ? verified.short : verified.label}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-2xl font-semibold ${small ? "px-2.5 py-1 text-sm" : "px-3 py-1.5"} ${STYLES[verified.level]}`}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {small ? verified.short : verified.label}
    </span>
  );
}

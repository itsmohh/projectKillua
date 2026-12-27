import { BadgeCheck, Clock } from "lucide-react";
import type { Verified } from "@/lib/verified";

const STYLES: Record<Verified["level"], string> = {
  // Quiet until there's something to warn about.
  fresh: "text-muted",
  aging: "rounded-control bg-sunken px-2.5 py-1 font-semibold",
  stale: "rounded-control bg-notice px-2.5 py-1 font-semibold text-ink",
};

/** The words carry the meaning. The color and icon only repeat it. */
export function VerifiedBadge({
  verified,
  small = false,
}: {
  verified: Verified;
  /** Shorter words, for cards. */
  small?: boolean;
}) {
  const Icon = verified.level === "fresh" ? BadgeCheck : Clock;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${STYLES[verified.level]}`}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {small ? verified.short : verified.label}
    </span>
  );
}

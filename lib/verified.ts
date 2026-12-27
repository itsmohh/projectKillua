import { daysBetween } from "./data/dates";
import { FRESH_DAYS, STALE_DAYS } from "./data/limits";
import { formatDate } from "./format";

export type Verified = {
  /** fresh: checked in the last 30 days. stale: more than 60 days ago. */
  level: "fresh" | "aging" | "stale";
  label: string;
};

/** What the "Last verified" badge says. Both dates are YYYY-MM-DD. */
export function describeVerified(lastVerified: string, today: string): Verified {
  const days = daysBetween(lastVerified, today);
  const label = `Last verified ${formatDate(lastVerified)}`;

  if (days > STALE_DAYS) return { level: "stale", label: `${label} · May be out of date` };
  if (days > FRESH_DAYS) return { level: "aging", label: `${label} · Over ${FRESH_DAYS} days ago` };
  return { level: "fresh", label };
}

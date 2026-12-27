import { daysBetween } from "./data/dates";
import { FRESH_DAYS, STALE_DAYS } from "./data/limits";
import { formatDate, formatShortDate } from "./format";

export type Verified = {
  /** fresh: checked in the last 30 days. stale: more than 60 days ago. */
  level: "fresh" | "aging" | "stale";
  label: string;
  /** The same, but shorter, for cards. */
  short: string;
};

/** What the "Last verified" badge says. Both dates are YYYY-MM-DD. */
export function describeVerified(lastVerified: string, today: string): Verified {
  const days = daysBetween(lastVerified, today);
  const say = (level: Verified["level"], note = "") => ({
    level,
    label: `Last verified ${formatDate(lastVerified)}${note}`,
    short: `Verified ${formatShortDate(lastVerified)}${note}`,
  });

  if (days > STALE_DAYS) return say("stale", " · May be out of date");
  if (days > FRESH_DAYS) return say("aging", ` · Over ${FRESH_DAYS} days ago`);
  return say("fresh");
}

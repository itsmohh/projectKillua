import { addDays, daysBetween } from "../data/dates";
import type { Program } from "../data/schema";
import { withCurrentStatus } from "../data/status";

export type Tier = "hot" | "warm" | "cold";

/** How often to check each tier, in days. See docs/BUILD_PLAN.md, section 6. */
export const CHECK_EVERY: Record<Tier, number> = { hot: 3, warm: 14, cold: 45 };
/** The updater runs this often, so anything due before its next run is due now. */
export const RUN_EVERY = CHECK_EVERY.hot;
const DEADLINE_SOON_DAYS = 45;
const RECENT_CHANGE_DAYS = 14;

/** `changedOn` is the day the listing's facts last changed, if we know it. */
export function tierOf(program: Program, today: string, changedOn: string | null): Tier {
  const current = withCurrentStatus(program, today);
  const isHot =
    (changedOn !== null && daysBetween(changedOn, today) <= RECENT_CHANGE_DAYS) ||
    current.offerings.some(
      ({ status, applicationDeadline, applicationDeadlineApprox }) =>
        status !== "closed" &&
        (status === "open" ||
          // We can't tell how close a rough deadline is, so play it safe.
          applicationDeadlineApprox !== null ||
          (applicationDeadline !== null &&
            daysBetween(today, applicationDeadline) <= DEADLINE_SOON_DAYS)),
    );
  if (isHot) return "hot";
  return current.status === "closed" ? "cold" : "warm";
}

/** The next day to check it: after its tier's wait, or sooner if a date comes up. */
export function nextCheck(program: Program, tier: Tier, today: string): string {
  const dates = program.offerings.flatMap(({ applicationOpens, applicationDeadline }) => [
    // Next year's cycle often opens around the same day.
    ...(applicationOpens ? [applicationOpens, nextAnniversary(applicationOpens, today)] : []),
    ...(applicationDeadline ? [addDays(applicationDeadline, 1)] : []),
  ]);
  return [addDays(today, CHECK_EVERY[tier]), ...dates.filter((date) => date > today)].sort()[0];
}

function nextAnniversary(date: string, today: string) {
  const inYear = (year: number) => {
    const [, month, day] = date.split("-").map(Number);
    // February 29 becomes March 1.
    return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
  };
  const year = Number(today.slice(0, 4));
  return inYear(year) > today ? inYear(year) : inYear(year + 1);
}

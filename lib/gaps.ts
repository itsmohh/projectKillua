import { daysBetween } from "./data/dates";
import { FRESH_DAYS } from "./data/limits";
import type { Program } from "./data/schema";
import { hasNoAges, isSummer } from "./values";

/** The most listings with missing facts to look at in one run. */
export const GAPS_PER_RUN = 10;
/** How long before we look again for a fact the site didn't give. */
const LOOK_AGAIN_DAYS = 90;

/** What to write in verificationNotes when the site doesn't say. See docs/UPDATER.md. */
const LOOKED = {
  age: /No age(?: or grade)? on the provider's site \(looked on (\d{4}-\d{2}-\d{2})\)/g,
  deadline: /No deadline on the provider's site \(looked on (\d{4}-\d{2}-\d{2})\)/g,
};
type Fact = keyof typeof LOOKED;

const hasNoDeadline = ({ offerings }: Program) =>
  !offerings.some((o) => o.applicationDeadline || o.applicationDeadlineApprox || o.rollingAdmission);

const isPriority = (program: Program) => program.cost.type === "paid_to_learn" || isSummer(program);

/** Published listings with no age or no deadline, in the order to look at them. */
export function findGaps(programs: Program[], today: string) {
  return programs
    .filter(({ status }) => status === "published")
    .map((program) => {
      const missing: Fact[] = [];
      if (hasNoAges(program)) missing.push("age");
      if (hasNoDeadline(program)) missing.push("deadline");
      const due = missing.filter((fact) => {
        const looked = [...(program.verificationNotes ?? "").matchAll(LOOKED[fact])].map(([, day]) => day).sort().at(-1);
        // Deadlines for paid and summer programs get posted during the year.
        const wait = fact === "deadline" && isPriority(program) ? FRESH_DAYS : LOOK_AGAIN_DAYS;
        return !looked || daysBetween(looked, today) >= wait;
      });
      return { program, missing, due };
    })
    .filter(({ missing }) => missing.length > 0)
    .toSorted(
      (a, b) =>
        Number(isPriority(b.program)) - Number(isPriority(a.program)) ||
        // One visit can fill in both.
        b.due.length - a.due.length ||
        Number(b.due.includes("age")) - Number(a.due.includes("age")) ||
        // Longest since checked first, so the updater works through all of them.
        (a.program.lastVerified ?? "").localeCompare(b.program.lastVerified ?? "") ||
        (a.program.slug < b.program.slug ? -1 : 1),
    );
}

/** The next ones to look at, for the health report. */
export function gapsReport(programs: Program[], today: string): string[] {
  const gaps = findGaps(programs, today);
  const priority = gaps.filter(({ program }) => isPriority(program));
  const count = (list: typeof gaps, fact: Fact) => list.filter(({ missing }) => missing.includes(fact)).length;
  const due = gaps.filter((gap) => gap.due.length > 0);
  return [
    "## Missing facts",
    "",
    "| | No age or grade | No deadline |",
    "|---|---|---|",
    `| Paid and summer programs | ${count(priority, "age")} | ${count(priority, "deadline")} |`,
    `| Everything else | ${count(gaps, "age") - count(priority, "age")} | ${count(gaps, "deadline") - count(priority, "deadline")} |`,
    "",
    `Look for these next, in this order (${due.length} in all):`,
    "",
    ...due.slice(0, GAPS_PER_RUN).map(({ program, due }) => `1. ${program.slug}: ${due.join(", ")}`),
    ...(due.length === 0 ? ["None."] : []),
  ];
}

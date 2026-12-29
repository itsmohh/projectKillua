import { TYPICAL_COURSE_CREDITS } from "./data/limits";
import type { Job, Offering, Program } from "./data/schema";

type Category = NonNullable<Program["category"]>;
type CostType = NonNullable<Program["cost"]["type"]>;
type Format = NonNullable<Program["location"]["format"]>;

export const NOT_CONFIRMED = "Not confirmed";
export const CLOSED_NOW = "Closed right now";

export const CATEGORIES: Record<Category, { label: string; meaning: string }> = {
  pre_college: {
    label: "Pre-college program",
    meaning: "College classes or campus programs for high school students.",
  },
  trade_school: {
    label: "Career training",
    meaning: "Classes and hands-on training for a skilled job.",
  },
  vocational_high_school: {
    label: "Vocational high school",
    meaning: "Public high school programs where you learn a career along with your regular classes.",
  },
  pre_apprenticeship: {
    label: "Pre-apprenticeship",
    meaning:
      "Training that prepares you for an apprenticeship, which is a paid job where you learn a trade.",
  },
  apprenticeship: {
    label: "Apprenticeship",
    meaning: "A paid job where you learn while you work.",
  },
  summer_trade_camp: {
    label: "Summer trade camp",
    meaning: "A short summer program that introduces hands-on trades.",
  },
  youth_program: {
    label: "Youth program",
    meaning: "Support with school, job skills or finding work.",
  },
  summer_job: {
    label: "Summer job or paid internship",
    meaning: "Paid work for young people, usually for a few weeks in the summer.",
  },
};

export const DUAL_ENROLLMENT = "Dual enrollment";

/** What kind of program it is, in a word or two. */
export function formatKind({ category, dualEnrollment }: Pick<Program, "category" | "dualEnrollment">) {
  if (dualEnrollment) return DUAL_ENROLLMENT;
  return category && CATEGORIES[category].label;
}

export const COST_LABELS: Record<CostType, string> = {
  paid_to_learn: "Get paid to learn",
  free: "Free",
  low_cost: "Low cost",
  paid: "Tuition required",
};

export const FORMAT_LABELS: Record<Format, string> = {
  in_person: "In person",
  online: "Online",
  hybrid: "Online and in person",
};

const STATUS_LABELS: Record<Offering["status"], string> = {
  open: "Open now",
  upcoming: "Not open yet",
  closed: "Closed",
  unknown: "Check the program's website for application status",
};

function formatTuition({ tuitionUsd, perCreditUsd, hasHigherPrices }: Program["cost"]) {
  const from = hasHigherPrices ? "From " : "";
  if (tuitionUsd !== null) return `${from}${formatUsd(tuitionUsd)}`;
  return perCreditUsd === null ? null : `${from}${formatUsd(perCreditUsd)} per credit`;
}

/** Said under "Tuition required" when a program charges but we don't know how much. */
export function formatPriceNote({ type, tuitionUsd, perCreditUsd }: Program["cost"]) {
  return type === "paid" && tuitionUsd === null && perCreditUsd === null
    ? "Price not posted, ask the school"
    : null;
}

/** The shortest true answer to "how much?", for cards. Null if we don't know. */
export function formatPrice(cost: Program["cost"], job: Job | null = null) {
  if (!cost.type) return null;
  if (job) return formatPay(job);
  if (cost.type === "free" || cost.type === "paid_to_learn") return COST_LABELS[cost.type];
  const price = formatTuition(cost)?.replace(" per credit", "/credit");
  if (!price) return COST_LABELS[cost.type];
  return cost.tuitionUsd !== null && !cost.hasHigherPrices ? `${price} tuition` : price;
}

/** "Pays $17 an hour (2026)", or that it's paid if the amount isn't posted. */
export function formatPay({ payType, payUsd, payMaxUsd, payYear }: Job) {
  if (payUsd === null) return "Paid, amount not posted";
  const amount = [payUsd, payMaxUsd].filter((usd) => usd !== null).map(formatUsd).join(" to ");
  return `Pays ${amount}${payType === "hourly" ? " an hour" : " in total"}${payYear === null ? "" : ` (${payYear})`}`;
}

/** One number to compare prices by. A price per credit counts as one typical course. */
export function comparablePrice({ type, tuitionUsd, perCreditUsd }: Program["cost"]) {
  if (type === "free" || type === "paid_to_learn") return 0;
  return tuitionUsd ?? (perCreditUsd === null ? null : perCreditUsd * TYPICAL_COURSE_CREDITS);
}

export function formatStatus(status: Offering["status"]) {
  return STATUS_LABELS[status];
}

export function formatUsd(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

/** 77250 becomes "$77K". */
export function formatThousands(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** "2027-05-15" becomes "May 15, 2027". */
export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(date));
}

/** "2026-12-26" becomes "Dec 26, 2026". */
export function formatShortDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function formatAges({ minAge, maxAge }: Pick<Program["eligibility"], "minAge" | "maxAge">) {
  if (minAge !== null && maxAge !== null) {
    return minAge === maxAge ? `${minAge}` : `${minAge} to ${maxAge}`;
  }
  if (minAge !== null) return `${minAge} and older`;
  if (maxAge !== null) return `${maxAge} and younger`;
  return NOT_CONFIRMED;
}

export function formatLocation({ format, city, state }: Program["location"]) {
  const place = [city, state].filter(Boolean).join(", ");
  return (
    [place, format && FORMAT_LABELS[format]].filter(Boolean).join(" · ") ||
    "Location not confirmed"
  );
}

/** The exact deadline, or roughly when it is if that's all the source says. */
export function formatDeadline(offering: Offering) {
  return offering.applicationDeadline
    ? formatDate(offering.applicationDeadline)
    : offering.applicationDeadlineApprox;
}

/** The offering's exact deadline, if people can still make it. */
export function nextExactDeadline(offering: Offering | null, today: string) {
  const deadline = offering?.applicationDeadline ?? null;
  return deadline !== null && offering?.status !== "closed" && deadline >= today ? deadline : null;
}

/**
 * Who can apply, in a few words for cards, like "Ages 16 to 24 · No diploma
 * needed". Null if the program posts none of it.
 */
export function formatWho({
  whoApplies,
  minAge,
  maxAge,
  gradeLevels,
  diplomaOrGedRequired,
}: Program["eligibility"]) {
  if (whoApplies !== null) return whoApplies;
  const facts = [
    gradeLevels && gradeLevels.length > 0
      ? formatGrades(gradeLevels)
      : (minAge !== null || maxAge !== null) && `Ages ${formatAges({ minAge, maxAge })}`,
    diplomaOrGedRequired === true && "Diploma or GED needed",
    diplomaOrGedRequired === false && "No diploma needed",
  ].filter(Boolean);
  return facts.length > 0 ? facts.join(" · ") : null;
}

/** [10, 11, 12] becomes "Grades 10 to 12". */
function formatGrades(grades: number[]) {
  const sorted = grades.toSorted((a, b) => a - b);
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  if (first === last) return `Grade ${first}`;
  if (last - first === sorted.length - 1 && sorted.length > 2) return `Grades ${first} to ${last}`;
  return `Grades ${sorted.slice(0, -1).join(", ")} and ${last}`;
}

/** "2027 details not posted yet", or null if the program has posted them. */
export function formatNotPosted({ detailsNotPostedFor }: Offering) {
  return detailsNotPostedFor === null ? null : `${detailsNotPostedFor} details not posted yet`;
}

/** The offering to feature: open, or else the next to open, or else unknown. */
export function currentOffering(program: Program): Offering | null {
  const { offerings } = program;
  return (
    offerings.find((o) => o.status === "open") ??
    offerings.find((o) => o.status === "upcoming") ??
    offerings.find((o) => o.status === "unknown") ??
    null
  );
}

/** These have a cutoff even when the school doesn't post it, so we always say so. */
export function formatNoDeadline({ category }: Program) {
  return category === "vocational_high_school" ? "Deadline not posted" : null;
}

/** Whether people can apply, in a few words for cards. Null if we don't know. */
export function formatApplications(program: Program) {
  if (program.status === "closed") return CLOSED_NOW;
  const offering = currentOffering(program);
  if (offering?.status === "open") return formatStatus("open");
  if (offering?.status !== "upcoming") return null;
  return offering.applicationOpens
    ? `Opens ${formatShortDate(offering.applicationOpens)}`
    : formatStatus("upcoming");
}

/**
 * The one date fact a card shows: the next deadline, or why there isn't one.
 * formatApplications says whether it's open. Null if we don't know. `deadline` is the next exact one, as YYYY-MM-DD.
 */
export function formatKeyFact(program: Program, deadline: string | null) {
  if (program.status === "closed") return "Not accepting applications";
  if (deadline) return `Apply by ${formatShortDate(deadline)}`;

  const offering = currentOffering(program);
  if (offering?.applicationDeadlineApprox) return `Apply by ${offering.applicationDeadlineApprox}`;
  if (offering?.detailsNotPostedFor) return formatNotPosted(offering);
  if (offering?.rollingAdmission) return "No set deadline";
  return offering?.status === "open" ? formatNoDeadline(program) : null;
}

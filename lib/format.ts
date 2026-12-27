import { TYPICAL_COURSE_CREDITS } from "./data/limits";
import type { Offering, Program } from "./data/schema";

type Category = NonNullable<Program["category"]>;
type CostType = NonNullable<Program["cost"]["type"]>;
type Format = NonNullable<Program["location"]["format"]>;

export const NOT_CONFIRMED = "Not confirmed yet";

export const CATEGORIES: Record<Category, { label: string; meaning: string }> = {
  pre_college: {
    label: "Pre-college program",
    meaning: "Try college classes or campus life while you're in high school.",
  },
  trade_school: {
    label: "Trade school",
    meaning: "Classes and hands-on practice that teach you a skilled job.",
  },
  pre_apprenticeship: {
    label: "Pre-apprenticeship",
    meaning:
      "Training that gets you ready for an apprenticeship, which is a paid job where you learn a trade.",
  },
  apprenticeship: {
    label: "Apprenticeship",
    meaning: "A paid job where you learn a trade as you work.",
  },
  summer_trade_camp: {
    label: "Summer trade camp",
    meaning: "A short summer program where you try out hands-on trades.",
  },
  youth_program: {
    label: "Youth program",
    meaning: "Help with school, job skills or finding work.",
  },
};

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
  unknown: "Check the program's site for application status",
};

/** "Low cost" always comes with the price, so people can judge for themselves. */
export function formatCost(cost: Program["cost"]) {
  if (!cost.type) return "Cost not confirmed yet";
  const price = formatTuition(cost);
  const label = COST_LABELS[cost.type];
  return cost.type === "low_cost" && price ? `${label} · ${price}` : label;
}

export function formatTuition({ tuitionUsd, perCreditUsd, hasHigherPrices }: Program["cost"]) {
  const from = hasHigherPrices ? "From " : "";
  if (tuitionUsd !== null) return `${from}${formatUsd(tuitionUsd)}`;
  return perCreditUsd === null ? null : `${from}${formatUsd(perCreditUsd)} per credit`;
}

/** The shortest true answer to "how much?", for cards. Null if we don't know. */
export function formatPrice(cost: Program["cost"]) {
  if (!cost.type) return null;
  if (cost.type === "free" || cost.type === "paid_to_learn") return COST_LABELS[cost.type];
  const price = formatTuition(cost)?.replace(" per credit", "/credit");
  if (!price) return COST_LABELS[cost.type];
  return cost.tuitionUsd !== null && !cost.hasHigherPrices ? `${price} tuition` : price;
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

/** "2027-01-07" becomes "Jan" and "7", for date badges. */
export function formatDayMonth(date: string) {
  const [month, day] = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
    .format(new Date(date))
    .split(" ");
  return { month, day };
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

export function formatAges({ minAge, maxAge }: Program["eligibility"]) {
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
    "Location not confirmed yet"
  );
}

/** The exact deadline, or roughly when it is if that's all the source says. */
export function formatDeadline(offering: Offering) {
  return offering.applicationDeadline
    ? formatDate(offering.applicationDeadline)
    : offering.applicationDeadlineApprox;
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

/**
 * The one date fact a card shows: the next deadline, or else whether it's open.
 * Null if we don't know. `deadline` is the next exact one, as YYYY-MM-DD.
 */
export function formatKeyFact(program: Program, deadline: string | null) {
  if (program.status === "closed") return "Closed right now";
  if (deadline) return `Apply by ${formatShortDate(deadline)}`;

  const offering = currentOffering(program);
  if (offering?.applicationDeadlineApprox) return `Apply by ${offering.applicationDeadlineApprox}`;
  if (offering?.status === "open") return formatStatus("open");
  return offering?.status === "upcoming" && offering.applicationOpens
    ? `Opens ${formatShortDate(offering.applicationOpens)}`
    : null;
}

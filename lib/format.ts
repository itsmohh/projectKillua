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
  paid: "Costs money",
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
};

export function formatCost(type: Program["cost"]["type"]) {
  return type ? COST_LABELS[type] : "Cost not confirmed yet";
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

/** "2027-05-15" becomes "May 15, 2027". */
export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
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

/** The offering to feature: one that's open, or else the next one to open. */
export function currentOffering(program: Program): Offering | null {
  const { offerings } = program;
  return (
    offerings.find((o) => o.status === "open") ??
    offerings.find((o) => o.status === "upcoming") ??
    null
  );
}

/** One line on when to apply, for the program list. */
export function formatTiming(program: Program) {
  if (program.status === "closed") return "Closed right now";

  const offering = currentOffering(program);
  if (!offering) return "Check with the program for dates";

  if (offering.status === "upcoming" && offering.applicationOpens) {
    return `Opens ${formatDate(offering.applicationOpens)}`;
  }
  const label = formatStatus(offering.status);
  return offering.applicationDeadline
    ? `${label} · Apply by ${formatDate(offering.applicationDeadline)}`
    : label;
}

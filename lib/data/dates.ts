import { CONFIRMATION_MONTHS } from "./limits";

/**
 * Today's date in New Jersey as YYYY-MM-DD. Builds run in UTC, where the next
 * day starts in the evening NJ time, so a UTC date would close listings early.
 */
export function todayInNewJersey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The last day a program's written answer counts before we have to ask again. */
export function confirmationExpires(confirmedOn: string): string {
  const [year, month, day] = confirmedOn.split("-").map(Number);
  const target = month - 1 + CONFIRMATION_MONTHS;
  // Day 0 of the next month is the last day of this one, so Aug 31 gives Feb 28.
  const lastDay = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, target, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days between two YYYY-MM-DD dates. */
export function daysBetween(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}

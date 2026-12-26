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

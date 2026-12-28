import { addDays } from "./data/dates";

/** Characters that mean something in a calendar file. */
const escape = (text: string) =>
  text.replace(/[\\;,]/g, (character) => `\\${character}`).replace(/\r?\n/g, "\\n");

/** Calendar lines hold at most 75 bytes. Longer ones go on, after a space. */
function fold(line: string) {
  const parts: string[] = [];
  let part = "";
  for (const character of line) {
    if (Buffer.byteLength(part + character) > 74) {
      parts.push(part);
      part = "";
    }
    part += character;
  }
  return [...parts, part].join("\r\n ");
}

/** An all-day event on the deadline, with a reminder a week before. */
export function deadlineCalendar({
  slug,
  title,
  deadline,
  url,
  today,
}: {
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  deadline: string;
  /** Our page about the program. */
  url: string;
  today: string;
}) {
  const compact = (date: string) => date.replaceAll("-", "");
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Program deadlines//EN",
      "BEGIN:VEVENT",
      `UID:${slug}-${deadline}@${new URL(url).hostname}`,
      `DTSTAMP:${compact(today)}T000000Z`,
      `DTSTART;VALUE=DATE:${compact(deadline)}`,
      `DTEND;VALUE=DATE:${compact(addDays(deadline, 1))}`,
      `SUMMARY:${escape(`Application deadline: ${title}`)}`,
      `DESCRIPTION:${escape(`Check the date on the program's website before you apply. ${url}`)}`,
      `URL:${url}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escape(`One week left to apply: ${title}`)}`,
      "TRIGGER:-P7D",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}

import { expect, it } from "vitest";
import { deadlineCalendar } from "./calendar";

const file = deadlineCalendar({
  slug: "summer",
  title: "Science, Math; and Señor Tecnología in a very long program name that goes on",
  deadline: "2027-02-28",
  url: "https://example.com/programs/summer",
  today: "2027-01-01",
});
const unfolded = file.replaceAll("\r\n ", "");

it("is an all-day event with a reminder a week before", () => {
  expect(unfolded).toContain("DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301\r\n");
  expect(unfolded).toContain("TRIGGER:-P7D");
  expect(unfolded).toContain("URL:https://example.com/programs/summer");
});

it("follows the calendar format, so every app can read it", () => {
  expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
  expect(unfolded).toContain("Application deadline: Science\\, Math\\; and Señor");
  for (const line of file.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
});

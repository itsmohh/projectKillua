import { describe, expect, it } from "vitest";
import { todayInNewJersey } from "./dates";
import { offeringSchema } from "./schema";
import { offeringStatus } from "./status";

const TODAY = "2027-05-15";

describe("offeringStatus", () => {
  it.each([
    ["deadline yesterday", { applicationDeadline: "2027-05-14", status: "open" }, "closed"],
    ["deadline yesterday, even if rolling", { applicationDeadline: "2027-05-14", rollingAdmission: true, status: "open" }, "closed"],
    ["deadline today", { applicationDeadline: TODAY, status: "open" }, "open"],
    ["opens tomorrow", { applicationOpens: "2027-05-16", status: "open" }, "upcoming"],
    ["opened today", { applicationOpens: TODAY, status: "upcoming" }, "open"],
    ["program already ended", { endDate: "2027-05-14", status: "open" }, "closed"],
    ["closed early", { applicationDeadline: "2027-06-01", status: "closed" }, "closed"],
    ["not clear from the site", { status: "unknown" }, "unknown"],
    ["not clear, but the deadline passed", { applicationDeadline: "2027-05-14", status: "unknown" }, "closed"],
    ["only a rough deadline", { applicationDeadlineApprox: "mid-May (exact date not posted)", status: "unknown" }, "unknown"],
    ["no dates", { status: "open" }, "open"],
    ["deadline ahead, opening date unknown", { applicationDeadline: "2027-06-01", status: "upcoming" }, "upcoming"],
  ])("%s", (_name, fields, expected) => {
    const offering = offeringSchema.parse({ id: "x", term: "X", ...fields });
    expect(offeringStatus(offering, TODAY)).toBe(expected);
  });
});

describe("todayInNewJersey", () => {
  it.each([
    ["2027-05-16T03:59:00Z", "2027-05-15"], // 11:59 pm in summer
    ["2027-05-16T04:00:00Z", "2027-05-16"], // midnight in summer
    ["2027-01-16T04:59:00Z", "2027-01-15"], // 11:59 pm in winter
  ])("%s is %s", (now, expected) => {
    expect(todayInNewJersey(new Date(now))).toBe(expected);
  });
});

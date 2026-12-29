import { describe, expect, it } from "vitest";
import { programSchema } from "./data/schema";
import {
  formatAges,
  formatApplications,
  formatDate,
  formatKeyFact,
  formatLocation,
  formatPrice,
  formatPriceNote,
  formatThousands,
  formatUsd,
  formatWho,
} from "./format";

const program = (changes: object) =>
  programSchema.parse({
    slug: "test",
    status: "published",
    sponsored: false,
    title: "Test",
    providerSlug: "test",
    location: {},
    eligibility: {},
    cost: {},
    howToApply: {},
    sources: [],
    ...changes,
  });

describe("formatting", () => {
  it.each([
    [{ type: "free", tuitionUsd: 0 }, "Free"],
    [{ type: "paid_to_learn", tuitionUsd: 0 }, "Get paid to learn"],
    [{ type: "paid", tuitionUsd: 1200 }, "$1,200 tuition"],
    [{ type: "low_cost", perCreditUsd: 60 }, "$60/credit"],
    [{ type: "paid" }, "Tuition required"],
    [{ type: "paid", tuitionUsd: 2097, hasHigherPrices: true }, "From $2,097"],
    [{ type: "paid", perCreditUsd: 496, hasHigherPrices: true }, "From $496/credit"],
    [{}, null],
  ])("price %o", (cost, expected) => {
    expect(formatPrice(program({ cost }).cost)).toBe(expected);
  });

  it.each([
    [{ payType: "hourly", payUsd: 17, payYear: 2026 }, "Pays $17 an hour (2026)"],
    [{ payType: "hourly", payUsd: 16.5, payMaxUsd: 18 }, "Pays $16.50 to $18 an hour"],
    [{ payType: "stipend", payUsd: 1200 }, "Pays $1,200 in total"],
    [{}, "Paid, amount not posted"],
  ])("pay %o", (job, expected) => {
    const listing = program({ category: "summer_job", cost: { type: "paid_to_learn" }, job });
    expect(formatPrice(listing.cost, listing.job)).toBe(expected);
  });

  it("says when a program charges but doesn't post its price", () => {
    const note = (cost: object) => formatPriceNote(program({ cost }).cost);
    expect(note({ type: "paid" })).toBe("Price not posted, ask the school");
    expect(note({ type: "paid", perCreditUsd: 90 })).toBeNull();
    expect(note({ type: "free" })).toBeNull();
  });

  it("badges", () => {
    expect(formatThousands(77_250)).toBe("$77K");
  });

  it.each([
    [{ minAge: 17, maxAge: 21 }, "17 to 21"],
    [{ minAge: 18 }, "18 and older"],
    [{ maxAge: 19 }, "19 and younger"],
    [{ minAge: 0 }, "0 and older"],
    [{}, "Not confirmed"],
  ])("ages %o", (eligibility, expected) => {
    expect(formatAges(program({ eligibility }).eligibility)).toBe(expected);
  });

  it("shows dates without shifting the day", () => {
    expect(formatDate("2027-05-15")).toBe("May 15, 2027");
  });

  it("shows money with cents only when needed", () => {
    expect([formatUsd(0), formatUsd(1500), formatUsd(99.5)]).toEqual(["$0", "$1,500", "$99.50"]);
  });


  it("never guesses a missing location", () => {
    expect(formatLocation(program({}).location)).toBe("Location not confirmed");
  });

  const offering = (fields: object) => ({ offerings: [{ id: "a", term: "A", ...fields }] });
  it.each([
    ["closed", { status: "closed" }, null, "Not accepting applications"],
    ["nothing known", {}, null, null],
    ["unknown status", offering({ status: "unknown" }), null, null],
    ["a deadline", offering({ status: "open" }), "2027-05-15", "Apply by May 15, 2027"],
    ["open with no deadline we know of", offering({ status: "open" }), null, null],
    ["applications all year", offering({ status: "unknown", rollingAdmission: true }), null, "No set deadline"],
    ["upcoming", offering({ status: "upcoming", applicationOpens: "2027-02-01" }), null, null],
    ["details not posted yet", offering({ status: "unknown", detailsNotPostedFor: 2027 }), null, "2027 details not posted yet"],
    ["a rough deadline", offering({ status: "unknown", applicationDeadlineApprox: "mid-January (exact date not posted)" }), null, "Apply by mid-January (exact date not posted)"],
  ])("key fact: %s", (_name, changes, deadline, expected) => {
    expect(formatKeyFact(program(changes), deadline)).toBe(expected);
  });

  it.each([
    ["closed", { status: "closed" }, "Closed right now"],
    ["open", offering({ status: "open", applicationDeadline: "2027-05-15" }), "Open now"],
    ["a date it opens", offering({ status: "upcoming", applicationOpens: "2027-02-01", applicationDeadline: "2027-05-15" }), "Opens Feb 1, 2027"],
    ["not open, with no date", offering({ status: "upcoming" }), "Not open yet"],
    ["a deadline alone", offering({ status: "unknown", applicationDeadline: "2027-05-15" }), null],
    ["rolling, but not confirmed open", offering({ status: "unknown", rollingAdmission: true }), null],
    ["nothing known", {}, null],
  ])("applications: %s", (_name, changes, expected) => {
    expect(formatApplications(program(changes))).toBe(expected);
  });
});

describe("formatWho", () => {
  const nothing = { whoApplies: null, minAge: null, maxAge: null, gradeLevels: null, diplomaOrGedRequired: null, residencyRequired: null, otherRequirements: null };
  it.each([
    [{}, null],
    [{ minAge: 16, maxAge: 24, diplomaOrGedRequired: false }, "Ages 16 to 24 · No diploma needed"],
    [{ minAge: 18, diplomaOrGedRequired: true }, "Ages 18 and older · Diploma or GED needed"],
    [{ minAge: 15, gradeLevels: [12, 10, 11] }, "Grades 10 to 12"],
    [{ gradeLevels: [11, 12] }, "Grades 11 and 12"],
    [{ gradeLevels: [9, 11, 12] }, "Grades 9, 11 and 12"],
    [{ gradeLevels: [11] }, "Grade 11"],
    [{ gradeLevels: [] }, null],
    [{ gradeLevels: [8], whoApplies: "8th graders applying for 9th grade" }, "8th graders applying for 9th grade"],
  ])("%o is %j", (known, text) => expect(formatWho({ ...nothing, ...known })).toBe(text));
});

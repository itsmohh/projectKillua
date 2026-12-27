import { describe, expect, it } from "vitest";
import { programSchema } from "./data/schema";
import {
  formatAges,
  formatCost,
  formatDate,
  formatDayMonth,
  formatLocation,
  formatPrice,
  formatThousands,
  formatTiming,
  formatUsd,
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
    [{ type: "paid" }, "Costs money"],
    [{}, "Cost not confirmed yet"],
  ])("price %o", (cost, expected) => {
    expect(formatPrice(program({ cost }).cost)).toBe(expected);
  });

  it("badges", () => {
    expect(formatThousands(77_250)).toBe("$77K");
    expect(formatDayMonth("2027-01-07")).toEqual({ month: "Jan", day: "7" });
  });

  it.each([
    [{ minAge: 17, maxAge: 21 }, "17 to 21"],
    [{ minAge: 18 }, "18 and older"],
    [{ maxAge: 19 }, "19 and younger"],
    [{ minAge: 0 }, "0 and older"],
    [{}, "Not confirmed yet"],
  ])("ages %o", (eligibility, expected) => {
    expect(formatAges(program({ eligibility }).eligibility)).toBe(expected);
  });

  it("shows dates without shifting the day", () => {
    expect(formatDate("2027-05-15")).toBe("May 15, 2027");
  });

  it("shows money with cents only when needed", () => {
    expect([formatUsd(0), formatUsd(1500), formatUsd(99.5)]).toEqual(["$0", "$1,500", "$99.50"]);
  });

  it("always gives the price of a low-cost program", () => {
    const label = (cost: object) => formatCost(program({ cost }).cost);
    expect(label({ type: "low_cost", perCreditUsd: 60 })).toBe("Low cost · $60 per credit");
    expect(label({ type: "low_cost", tuitionUsd: 450 })).toBe("Low cost · $450");
    expect(label({ type: "paid", tuitionUsd: 2150 })).toBe("Costs money");
  });

  it("never guesses a missing location", () => {
    expect(formatLocation(program({}).location)).toBe("Location not confirmed yet");
  });

  it.each([
    ["closed", { status: "closed" }, "Closed right now"],
    ["no offerings", {}, "Check with the program for dates"],
    ["open", { offerings: [{ id: "a", term: "A", status: "open", applicationDeadline: "2027-05-15" }] }, "Open now · Apply by May 15, 2027"],
    ["upcoming", { offerings: [{ id: "a", term: "A", status: "upcoming", applicationOpens: "2027-02-01" }] }, "Opens February 1, 2027"],
    ["upcoming with a deadline", { offerings: [{ id: "a", term: "A", status: "upcoming", applicationOpens: "2027-02-01", applicationDeadline: "2027-03-01" }] }, "Opens February 1, 2027 · Apply by March 1, 2027"],
    ["unknown", { offerings: [{ id: "a", term: "A", status: "unknown" }] }, "Check the program's site for application status"],
    ["rough deadline", { offerings: [{ id: "a", term: "A", status: "unknown", applicationDeadlineApprox: "mid-January (exact date not posted)" }] }, "Check the program's site for application status · Apply by mid-January (exact date not posted)"],
    ["open beats upcoming", { offerings: [{ id: "a", term: "A", status: "upcoming" }, { id: "b", term: "B", status: "open" }] }, "Open now"],
  ])("timing: %s", (_name, changes, expected) => {
    expect(formatTiming(program(changes))).toBe(expected);
  });
});

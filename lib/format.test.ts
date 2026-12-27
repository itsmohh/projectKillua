import { describe, expect, it } from "vitest";
import { programSchema } from "./data/schema";
import {
  formatAges,
  formatCost,
  formatDate,
  formatDayMonth,
  formatKeyFact,
  formatLocation,
  formatPrice,
  formatThousands,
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
    [{ type: "paid" }, "Tuition required"],
    [{ type: "paid", tuitionUsd: 2097, hasHigherPrices: true }, "From $2,097"],
    [{ type: "paid", perCreditUsd: 496, hasHigherPrices: true }, "From $496/credit"],
    [{}, null],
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
    expect(label({ type: "paid", tuitionUsd: 2150 })).toBe("Tuition required");
  });

  it("never guesses a missing location", () => {
    expect(formatLocation(program({}).location)).toBe("Location not confirmed yet");
  });

  const offering = (fields: object) => ({ offerings: [{ id: "a", term: "A", ...fields }] });
  it.each([
    ["closed", { status: "closed" }, null, "Closed right now"],
    ["nothing known", {}, null, null],
    ["unknown status", offering({ status: "unknown" }), null, null],
    ["a deadline", offering({ status: "open" }), "2027-05-15", "Apply by May 15, 2027"],
    ["open", offering({ status: "open" }), null, "Open now"],
    ["upcoming", offering({ status: "upcoming", applicationOpens: "2027-02-01" }), null, "Opens Feb 1, 2027"],
    ["a rough deadline", offering({ status: "unknown", applicationDeadlineApprox: "mid-January (exact date not posted)" }), null, "Apply by mid-January (exact date not posted)"],
  ])("key fact: %s", (_name, changes, deadline, expected) => {
    expect(formatKeyFact(program(changes), deadline)).toBe(expected);
  });
});

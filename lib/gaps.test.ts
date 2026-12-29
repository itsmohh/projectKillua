import path from "node:path";
import { describe, expect, it } from "vitest";
import { readDataFiles } from "./data/files";
import { programSchema, type Program } from "./data/schema";
import { GAPS_PER_RUN, findGaps, gapsReport } from "./gaps";

const [example] = readDataFiles(path.join(__dirname, "../data/_examples"), "programs").map((file) =>
  programSchema.parse(JSON.parse(file.text)),
);
const TODAY = "2027-02-01";
const NO_AGES = { ...example.eligibility, whoApplies: null, minAge: null, maxAge: null, gradeLevels: null, diplomaOrGedRequired: null };
const HAS_AGE = { ...NO_AGES, minAge: 16 };

/** A training program that costs money, with no age and no deadline. */
const program = (slug: string, changes: Partial<Program> = {}): Program => ({
  ...example,
  slug,
  status: "published",
  title: "Welding",
  category: "trade_school",
  cost: { ...example.cost, type: "paid" },
  eligibility: NO_AGES,
  offerings: [],
  verificationNotes: null,
  lastVerified: "2027-01-01",
  ...changes,
});
const PAID = { cost: { ...example.cost, type: "paid_to_learn" as const } };
const order = (...programs: Program[]) =>
  findGaps(programs, TODAY).filter(({ due }) => due.length > 0).map(({ program, due }) => `${program.slug}: ${due}`);
const looked = (what: string, day: string) => ({ verificationNotes: `${what} on the provider's site (looked on ${day}).` });

describe("findGaps", () => {
  it("puts paid and summer programs first, then ones missing both, then ages, then the oldest check", () => {
    expect(
      order(
        program("newer"),
        program("older", { lastVerified: "2026-12-01" }),
        program("deadline-only", { eligibility: HAS_AGE }),
        program("paid", { ...PAID, eligibility: HAS_AGE }),
        program("summer", { category: "summer_trade_camp" }),
      ),
    ).toEqual(["summer: age,deadline", "paid: deadline", "older: age,deadline", "newer: age,deadline", "deadline-only: deadline"]);
  });

  it("counts a rough deadline or rolling admission as an answer", () => {
    const [offering] = example.offerings;
    const blank = { ...offering, applicationDeadline: null, applicationDeadlineApprox: null, rollingAdmission: null };
    const having = (changes: object) => program("a", { eligibility: HAS_AGE, offerings: [{ ...blank, ...changes }] });
    expect(order(having({}))).toEqual(["a: deadline"]);
    expect(order(having({ applicationDeadlineApprox: "mid-May" }))).toEqual([]);
    expect(order(having({ rollingAdmission: true }))).toEqual([]);
  });

  it("waits before looking again for something the site didn't give", () => {
    const old = (what: string, day: string, changes = {}) => program("a", { ...changes, ...looked(what, day) });
    expect(order(old("No age or grade", "2026-12-28"))).toEqual(["a: deadline"]);
    expect(order(old("No age or grade", "2026-11-01"))).toEqual(["a: age,deadline"]);
    expect(order(old("No deadline", "2026-12-28", { eligibility: HAS_AGE }))).toEqual([]);
    // Paid and summer programs post their dates during the year.
    expect(order(old("No deadline", "2026-12-28", { ...PAID, eligibility: HAS_AGE }))).toEqual(["a: deadline"]);
  });

  it("leaves out closed programs and drafts", () => {
    expect(order(program("a", { status: "closed" }), program("b", { status: "draft" }))).toEqual([]);
  });
});

it("shows one run's worth", () => {
  const many = Array.from({ length: 15 }, (_, i) => program(`p-${i}`));
  const report = gapsReport(many, TODAY);
  expect(report.filter((line) => line.startsWith("1. "))).toHaveLength(GAPS_PER_RUN);
  expect(report.join("\n")).toContain("(15 in all)");
});

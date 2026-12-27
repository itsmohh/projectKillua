import path from "node:path";
import { describe, expect, it } from "vitest";
import { readDataFiles } from "./data/files";
import { programSchema, type Program } from "./data/schema";
import { valuesCoverage } from "./values";

const EXAMPLES = path.join(__dirname, "../data/_examples");
const [example] = readDataFiles(EXAMPLES, "programs").map((file) =>
  programSchema.parse(JSON.parse(file.text)),
);

/** A published listing that counts toward nothing, plus some changes. */
function program(changes: Partial<Program>, eligibility: Partial<Program["eligibility"]> = {}): Program {
  return {
    ...example,
    status: "published",
    title: "Welding",
    category: "trade_school",
    credentialEarned: null,
    offerings: [],
    cost: { ...example.cost, type: "paid" },
    ...changes,
    eligibility: {
      ...example.eligibility,
      minAge: null,
      maxAge: null,
      gradeLevels: null,
      diplomaOrGedRequired: null,
      ...eligibility,
    },
  };
}
const cost = (type: Program["cost"]["type"]) => ({ cost: { ...example.cost, type } });
const term = (words: string) => ({ offerings: [{ ...example.offerings[0], term: words }] });

/** The published count in one row. */
function count(name: string, ...programs: Program[]) {
  const row = valuesCoverage(programs).find((line) => line.startsWith(`| ${name} |`));
  return Number(row?.split("|")[2]);
}

describe("valuesCoverage", () => {
  it.each<[string, Program, number]>([
    ["Free", program(cost("free")), 1],
    ["Free", program(cost("low_cost")), 0],
    ["Get paid to learn", program(cost("paid_to_learn")), 1],
    ["Get paid to learn", program(cost("free")), 0],
    ["Open to ages 14–17", program({}, { minAge: 17 }), 1],
    ["Open to ages 14–17", program({}, { minAge: 18 }), 0],
    ["Open to ages 14–17", program({}, { maxAge: 13 }), 0],
    ["Open to ages 14–17", program({}, { minAge: 17, diplomaOrGedRequired: true }), 0],
    ["Open to ages 14–17", program({}, { gradeLevels: [9, 10] }), 1],
    ["Open to ages 14–17", program({}, { gradeLevels: [6, 7, 8] }), 0],
    ["Open to ages 14–17", program({}), 0],
    ["Summer programs", program({ category: "summer_trade_camp" }), 1],
    ["Summer programs", program({ category: "pre_college", title: "Summer Scholars" }), 1],
    ["Summer programs", program({ category: "pre_college", ...term("Summer 2027") }), 1],
    ["Summer programs", program(term("Summer 2027")), 0],
    ["Dual enrollment", program({ category: "pre_college", title: "College Courses for High School Students" }), 1],
    ["Dual enrollment", program({ category: "pre_college", title: "Early College Summer Program" }), 0],
    ["Dual enrollment", program({ credentialEarned: "College credits" }), 0],
    ["Apprenticeships", program({ category: "apprenticeship" }), 1],
    ["Apprenticeships", program({ category: "pre_apprenticeship" }), 0],
  ])("%s, case %#", (name, listing, expected) => {
    expect(count(name, listing)).toBe(expected);
  });

  it("counts drafts on their own and leaves out closed and archived programs", () => {
    const lines = valuesCoverage([
      program(cost("free")),
      program({ ...cost("free"), status: "draft" }),
      program({ ...cost("free"), status: "closed" }),
      program({ ...cost("free"), status: "archived" }),
    ]);
    expect(lines).toContain("| Free | 1 | 1 |");
  });

  it("names every value tied for weakest", () => {
    const text = valuesCoverage([
      program({ ...cost("free"), category: "apprenticeship" }, { minAge: 14 }),
      program({ ...cost("paid_to_learn"), category: "summer_trade_camp" }),
    ]).join("\n");
    expect(text).toContain("**Weakest: Dual enrollment** (0 of 2 published programs)");
    expect(valuesCoverage([]).join("\n")).toContain("**Weakest: Free, Get paid to learn, Open");
  });

  it("says how many listings give no age or grade", () => {
    const text = valuesCoverage([program({}), program({}, { diplomaOrGedRequired: true })]).join("\n");
    expect(text).toContain("1 more don't give either");
  });

  it("lists the ones with no age or grade, longest since checked first", () => {
    const text = valuesCoverage([
      program({ slug: "newer", lastVerified: "2026-12-26" }),
      program({ slug: "older", lastVerified: "2026-12-01" }),
      program({ slug: "has-age" }, { minAge: 16 }),
    ]).join("\n");
    expect(text).toContain("longest since checked first: older, newer.");
  });
});

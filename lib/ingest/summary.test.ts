import path from "node:path";
import { describe, expect, it } from "vitest";
import { readCandidates, type Candidate } from "../data/candidates";
import { readOccupations } from "../data/reference";
import { programSchema } from "../data/schema";
import { refreshSummary } from "./summary";

const occupations = readOccupations();
const all = readCandidates(path.join(__dirname, "../../data/candidates"));
const base = all.find((c) => c.source === "scorecard")!;
const candidate = (id: string, name: string): Candidate => ({
  ...base,
  id,
  trades: { hvac: ["cip"] },
  provider: { ...base.provider, name, ipedsUnitId: id },
});
const old = candidate("111111", "Old School");

const summarize = (after: Candidate[], extra = {}) =>
  refreshSummary({
    before: { candidates: [old], occupations },
    after: { candidates: after, occupations },
    programs: [],
    providers: [],
    decisions: { exclude: [], notDuplicates: [] },
    failed: [],
    ...extra,
  });

describe("refreshSummary", () => {
  it("lists new programs and counts changes", () => {
    const text = summarize([{ ...old, recentAwards: 9999 }, candidate("222222", "New School")]);
    expect(text).toContain("## New programs to look into\n\n- New School, ");
    expect(text).not.toContain("- Old School");
    expect(text).toContain("| College Scorecard | 1 | 1 | 0 |");
    expect(text).toContain("New Jersey wages: no change");
  });

  it("leaves out programs a person already ruled out", () => {
    const { name, city } = candidate("222222", "New School").provider;
    const exclude = [{ provider: name, city: city!, decidedOn: "2026-12-26", reason: "Not relevant" }];
    const text = summarize([old, candidate("222222", "New School")], {
      decisions: { exclude, notDuplicates: [] },
    });
    expect(text).not.toContain("New programs");
  });

  it("leaves out trades on hold", () => {
    const text = summarize([old, candidate("222222", "New School")], { onHold: ["hvac"] });
    expect(text).not.toContain("New programs");
  });

  it("points out a listed program that disappeared", () => {
    const providers = [{ slug: "old-school", name: "Old School", city: null, externalIds: { ipedsUnitId: "111111" } }];
    const programs = [
      programSchema.parse({
        slug: "old-hvac", status: "draft", sponsored: false, title: "HVAC", providerSlug: "old-school",
        trades: ["hvac"], location: {}, eligibility: {}, cost: {}, howToApply: {}, sources: [],
      }),
    ];
    const text = summarize([], { providers, programs });
    expect(text).toContain("no longer in the official data");
    expect(text).toContain("(old-hvac)");
  });

  it("recognizes a school that two sources spell differently", () => {
    const other: Candidate = {
      ...old,
      id: "old-school-hvac",
      source: "training-provider-results",
      discoveryOnly: true,
      provider: { ...old.provider, name: "Old School PCS" },
    };
    const text = summarize([old, other], { before: { candidates: [other], occupations } });
    expect(text).not.toContain("New programs");
    expect(text).not.toContain("no longer");
    expect(text).toContain("| College Scorecard | 1 | 0 | 0 |");
  });

  it("shows new wages and sources that failed", () => {
    const newer = structuredClone(occupations);
    newer.year++;
    newer.occupations[0].annualMedian = 81234;
    newer.occupations[0].entry.education = "Bachelor's degree";
    const text = summarize([old], {
      after: { candidates: [old], occupations: newer },
      failed: ["College Scorecard"],
    });
    expect(text).toContain("**College Scorecard.** We kept last week's data.");
    expect(text).toContain("$81,234");
    expect(text).toContain("now usually needs: Bachelor's degree");
  });

  it("doesn't let a name from outside act as Markdown", () => {
    const text = summarize([candidate("222222", "[x](https://evil.example) @someone <b>")]);
    expect(text).not.toMatch(/\[x\]|@someone|<b>/);
  });
});

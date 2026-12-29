import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { canAutoMerge, classifyFile, reviewList, urgentChanges } from "./classify";

const FILE = "data/programs/nj/american-institute-clifton-electrical.json";
const original = readFileSync(path.join(__dirname, "../..", FILE), "utf8");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const edit = (change: (json: any) => void) => {
  const json = JSON.parse(original);
  change(json);
  return classifyFile(FILE, original, JSON.stringify(json));
};

describe("classifyFile", () => {
  it("lets through dates, wording and links on the same site", () => {
    const result = edit((p) => {
      p.lastVerified = "2027-01-10";
      p.freshness = { tier: "warm", nextCheckDue: "2027-01-24" };
      p.summary = "Pick up basic electrician skills in Clifton, with some classes online and labs on campus.";
      p.howToApply.url = "https://americaninstitute.edu/apply-now/";
      for (const source of p.sources) source.retrievedAt = "2027-01-10";
      p.sources[0].url = "https://www.americaninstitute.edu/clifton/";
    });
    expect(result).toEqual({ path: FILE, kind: "routine", changes: [] });
  });

  it.each([
    ["cost", (p: { cost: object }) => Object.assign(p.cost, { tuitionUsd: 12000 })],
    ["eligibility", (p: { eligibility: object }) => Object.assign(p.eligibility, { minAge: 17 })],
    ["status", (p: { status: string }) => (p.status = "closed")],
    ["a link to another site", (p: { howToApply: { url: string } }) => (p.howToApply.url = "https://other.example/")],
    ["a price in the summary", (p: { summary: string }) => (p.summary += " It's free.")],
    ["a date in the summary", (p: { summary: string }) => (p.summary += " Hurry before May.")],
    ["a link in the summary", (p: { summary: string }) => (p.summary += " See www.other.example.")],
    ["a word that flips the meaning", (p: { summary: string }) => (p.summary = p.summary.replace("some classes", "no classes"))],
    ["an insecure link", (p: { howToApply: { url: string } }) => (p.howToApply.url = "http://www.americaninstitute.edu/")],
    ["a removed summary", (p: { summary: null }) => (p.summary = null)],
    ["a removed check date", (p: { lastVerified: null }) => (p.lastVerified = null)],
    ["a source's words", (p: { sources: { excerpt: string }[] }) => (p.sources[0].excerpt = "Other words")],
    ["a source on another site", (p: { sources: { url: string }[] }) => (p.sources[0].url = "https://other.example/")],
    ["a new deadline", (p: { offerings: object[] }) => p.offerings.push({ id: "f", term: "F", status: "unknown", applicationDeadline: "2027-05-01" })],
  ])("sends %s to review", (_name, change) => {
    expect(edit(change).kind).toBe("review");
  });

  it("lets through new check dates on aid, but not a new fact", () => {
    const file = "data/reference/aid.json";
    const aid = (what: string, lastVerified: string | null) => JSON.stringify([{ what, lastVerified }]);
    const kind = (after: string) => classifyFile(file, aid("a", "2027-01-01"), after).kind;
    expect(kind(aid("a", "2027-01-04"))).toBe("routine");
    expect(kind(aid("b", "2027-01-04"))).toBe("review");
    expect(kind(aid("a", null))).toBe("review");
  });

  it("sends a different form on a shared site to review", () => {
    const at = (url: string) => {
      const json = JSON.parse(original);
      json.howToApply.url = url;
      return JSON.stringify(json);
    };
    const [one, two] = ["a", "b"].map((id) => at(`https://docs.google.com/forms/d/${id}/viewform`));
    expect(classifyFile(FILE, one, two).kind).toBe("review");
    expect(classifyFile(FILE, one, one).kind).toBe("routine");
  });

  it("only auto-merges routine changes to files the daily updater owns", () => {
    const auto = (path: string, kind: "routine" | "review" | "code") =>
      canAutoMerge({ path, kind, changes: [] });
    expect(auto(FILE, "routine")).toBe(true);
    expect(auto("data/state/schedule.json", "routine")).toBe(true);
    expect(auto("data/state/watch.json", "routine")).toBe(true);
    expect(auto("data/universe/watchlist.json", "routine")).toBe(true);
    expect(auto("data/candidates/watchlist.json", "routine")).toBe(true);
    expect(auto("data/universe/checks.json", "routine")).toBe(false);
    expect(auto(FILE, "review")).toBe(false);
    expect(auto("data/reference/occupations.json", "routine")).toBe(false);
    expect(auto("data/candidates/scorecard/a.json", "routine")).toBe(false);
    expect(auto("package.json", "code")).toBe(false);
  });

  it.each([
    ["a close deadline that moved", "offerings.a.applicationDeadline", "2027-01-10", "2027-01-20", true],
    ["a new date that's close", "offerings.a.applicationDeadline", "2027-03-01", "2027-01-14", true],
    ["a close deadline that's gone", "offerings.a.applicationDeadline", "2027-01-10", "not confirmed", true],
    ["a deadline 14 days away", "offerings.a.applicationDeadline", "not confirmed", "2027-01-15", false],
    ["a deadline that passed", "offerings.a.applicationDeadline", "2026-12-31", "2027-06-01", false],
    ["a program that closed", "status", "published", "closed", true],
    ["a program that ended", "status", "published", "archived", true],
    ["a term that opened", "offerings.a.status", "unknown", "open", true],
    ["a term that's now upcoming", "offerings.a.status", "unknown", "upcoming", false],
    ["a published draft", "status", "draft", "published", false],
    ["a price", "cost.tuitionUsd", "100", "200", false],
  ])("knows if %s is urgent", (_name, what, before, after, urgent) => {
    const file = { path: FILE, kind: "review" as const, changes: [{ what, before, after, sources: [] }] };
    expect(urgentChanges(file, "2027-01-01")).toHaveLength(urgent ? 1 : 0);
  });

  it("shows before, after and the source", () => {
    const result = edit((p) => {
      p.eligibility.diplomaOrGedRequired = false;
    });
    expect(result.changes).toEqual([
      {
        what: "eligibility.diplomaOrGedRequired",
        before: "true",
        after: "false",
        sources: ["https://www.americaninstitute.edu/admissions/admission-process/"],
      },
    ]);
    expect(reviewList([result])).toContain("| eligibility.diplomaOrGedRequired | true | false | https://");
  });

  it("sends new, deleted and unknown files to review, and keeps code out", () => {
    expect(classifyFile(FILE, null, original).kind).toBe("review");
    expect(classifyFile(FILE, original, null).kind).toBe("review");
    expect(classifyFile("data/state/force-check.json", "[]", "[1]").kind).toBe("review");
    expect(classifyFile("data/reference/trades.json", "{}", "{ }").kind).toBe("review");
    expect(classifyFile("data/reference/occupations.json", "{}", "{ }").kind).toBe("routine");
    expect(classifyFile("data/state/pages.json", null, "{}").kind).toBe("routine");
    expect(classifyFile("package.json", "{}", "{ }").kind).toBe("code");
  });
});

import { describe, expect, it } from "vitest";
import { offeringSchema, programSchema, sourceSchema } from "./schema";

const program = {
  slug: "test-program",
  status: "draft",
  sponsored: false,
  title: "Test program",
  providerSlug: "test-provider",
  location: {},
  eligibility: {},
  cost: {},
  howToApply: {},
  sources: [],
};

const source = {
  url: "https://example.com",
  sourceType: "webpage",
  retrievedAt: "2026-12-26",
  supports: ["title"],
  excerpt: "Test program",
};

const offering = { id: "summer-2027", term: "Summer 2027", status: "upcoming" };

const accepts = (value: unknown) =>
  programSchema.safeParse(value).success;

describe("sites that can't be sources", () => {
  it.each([
    ["https://www.trainingproviderresults.gov/data/x.xlsx", false],
    ["https://careeronestop.org/x", false],
    ["https://notcareeronestop.org/x", true],
  ])("%s: allowed is %s", (url, allowed) => {
    expect(sourceSchema.safeParse({ ...source, url }).success).toBe(allowed);
  });
});

describe("programSchema", () => {
  it("turns unknown facts into null", () => {
    const parsed = programSchema.parse(program);
    expect(parsed.cost.tuitionUsd).toBeNull();
    expect(parsed.eligibility.minAge).toBeNull();
    expect(parsed.lastVerified).toBeNull();
  });

  it.each([
    ["a misspelled field", { titel: "Oops" }],
    ["a sponsored listing", { sponsored: true }],
    ["an unknown status", { status: "live" }],
    ["a slug with spaces", { slug: "test program" }],
    ["a minimum age above the maximum", { eligibility: { minAge: 21, maxAge: 16 } }],
    ["a free program with tuition", { cost: { type: "free", tuitionUsd: 100 } }],
    ["a script link", { howToApply: { url: "javascript:alert(1)" } }],
    ["an impossible date", { lastVerified: "2026-02-30" }],
    ["an archived program with no reason", { status: "archived" }],
  ])("rejects %s", (_name, change) => {
    expect(accepts(program)).toBe(true);
    expect(accepts({ ...program, ...change })).toBe(false);
  });
});

describe("sourceSchema", () => {
  const words = (count: number) => Array(count).fill("word").join(" ");

  it("allows excerpts under 25 words only", () => {
    const check = (excerpt: string) =>
      sourceSchema.safeParse({ ...source, excerpt }).success;
    expect(check(words(24))).toBe(true);
    expect(check(words(25))).toBe(false);
  });

  it("requires an excerpt for webpages", () => {
    expect(sourceSchema.safeParse({ ...source, excerpt: null }).success).toBe(false);
  });

  it("requires a record ID or excerpt for API sources", () => {
    const api = { ...source, sourceType: "api", excerpt: null };
    expect(sourceSchema.safeParse(api).success).toBe(false);
    expect(sourceSchema.safeParse({ ...api, apiRecordId: "123" }).success).toBe(true);
  });
});

describe("offeringSchema", () => {
  it.each([
    [{ applicationOpens: "2027-05-01", applicationDeadline: "2027-04-01" }],
    [{ startDate: "2027-08-01", endDate: "2027-07-01" }],
  ])("rejects dates in the wrong order: %o", (dates) => {
    expect(offeringSchema.safeParse(offering).success).toBe(true);
    expect(offeringSchema.safeParse({ ...offering, ...dates }).success).toBe(false);
  });
});

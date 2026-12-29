import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ChangedFile } from "../changes/git";
import { readDataFiles } from "../data/files";
import { readUniverse } from "../data/universe";
import type { GetPage } from "../verify/crawler";
import { newListings } from "./new-listings";
import { reviewCode, reviewSchema, type Review } from "./review";
import { batchProblems, isOfficial, listingProblems, officialSites, organization, pageProblems, reviewProblems } from "./rules";

const dataDir = path.join(process.cwd(), "data/_examples");
const file = (kind: "programs" | "providers", slug: string) =>
  readDataFiles(dataDir, kind).find((item) => item.slug === slug)!;
const add = (at: string, after: string): ChangedFile => ({ path: `data/${at}`, before: null, after });

// Judged as if we'd just found it. The examples never change, so real listings can.
const SLUG = "example-electrical-pre-apprenticeship";
const real = file("programs", SLUG);
const json = JSON.parse(real.text);
type Json = typeof json;
const review = (text: string, changes: Partial<Review> = {}): Review => ({
  listing: SLUG,
  reviewed: reviewCode(text, null),
  reviewedOn: "2027-01-05",
  agrees: true,
  answers: { rightProgram: true, relevant: true, stillOffered: true, wording: true, provider: true, notDuplicate: true },
  sources: json.sources,
  problems: [],
  ...changes,
});
function listing(changes: Json = {}, reviewed: Partial<Review> | null = {}, extra: ChangedFile[] = []) {
  const text = JSON.stringify({ ...json, status: "published", ...changes });
  const files = [add(real.path, text), ...extra];
  if (reviewed) files.push(add(`reviews/${SLUG}.json`, JSON.stringify(review(text, reviewed))));
  const result = newListings(files, dataDir, true, readUniverse());
  return { item: result.listings[0], site: result.site, rest: result.rest };
}
const problems = (changes: Json, extra: ChangedFile[] = []) => {
  const { item, site } = listing(changes, {}, extra);
  return listingProblems(item, site);
};

describe("official sites", () => {
  const sites = officialSites(listing().site);
  it("are government sites and ones on our lists, never shared ones", () => {
    expect(isOfficial("https://www.nj.gov/labor", sites)).toBe(true);
    expect(isOfficial("https://precollegesummer.rutgers.edu/x", sites)).toBe(true);
    expect(isOfficial("https://www.best-nj-schools.example.net/", sites)).toBe(false);
    expect(isOfficial("https://rutgers.edu.example.net/", sites)).toBe(false);
    expect(isOfficial("https://notrutgers.edu/", sites)).toBe(false);
    expect(isOfficial("https://docs.google.com/document/d/1", sites)).toBe(false);
  });
  it("include cities and county parks, but private employers only once we list them", () => {
    expect(isOfficial("https://www.camdencounty.com/parks", sites)).toBe(true);
    expect(isOfficial("https://www.hackensack.org/jobs", sites)).toBe(true);
    expect(isOfficial("https://www.virtua.org/teens", sites)).toBe(false);
    expect(isOfficial("https://metroymcas.org/jobs", sites)).toBe(false);
    const { site } = listing();
    const live = { ...site.providers[0], slug: "metro-y", website: "https://metroymcas.org/" };
    const after = officialSites({ ...site, providers: [...site.providers, live] });
    expect(isOfficial("https://metroymcas.org/jobs", after)).toBe(true);
  });
  it("don't mix up towns that share an address ending", () => {
    expect(organization("https://pace.paterson.k12.nj.us/x")).toBe("pace.paterson.k12.nj.us");
    expect(organization("https://www.mccc.edu/x")).toBe("mccc.edu");
  });
});

describe("a new listing", () => {
  it("can go live when everything is right", () => {
    expect(problems({})).toEqual([]);
    expect(reviewProblems(listing().item)).toEqual([]);
  });

  it("goes to the owner without a cost, or if it isn't ready", () => {
    expect(problems({ cost: { ...json.cost, type: null } })).toEqual(["the cost isn't confirmed"]);
    expect(problems({ status: "draft" })).toEqual(["its status is draft"]);
  });

  it("goes to the owner if a source or the apply link isn't official", () => {
    const sources = [...json.sources, { ...json.sources[0], url: "https://best-schools.example.net/" }];
    expect(problems({ sources }).join()).toContain("isn't an official site");
    expect(problems({ howToApply: { ...json.howToApply, url: "https://forms.gle/x" } }).join()).toContain("apply link");
    const answer = { sourceType: "provider_confirmation", confirmedOn: "2027-01-01", answeredBy: "Director", supports: ["title"], quote: "Yes." };
    expect(problems({ sources: [...json.sources, answer] })).toContain("a written answer needs the owner");
  });

  it("goes to the owner if we may already have it", () => {
    const { item, site } = listing();
    const twin = { ...item.program, slug: "twin" };
    expect(listingProblems(item, { ...site, programs: [twin] })).toEqual(["it may be a duplicate of twin"]);
    expect(listingProblems(item, site, [item.program, twin])).toEqual(["it may be a duplicate of twin"]);
    expect(listingProblems(item, { ...site, programs: [item.program] })).toContain("it's already on main");
  });

  it("goes to the owner if its provider is new and not on an official list", () => {
    const provider = JSON.parse(file("providers", json.providerSlug).text);
    const unknown = { ...provider, slug: "new-school", website: "https://new-school.example.net/", externalIds: {} };
    const extra = [add("providers/nj/new-school.json", JSON.stringify(unknown))];
    expect(problems({ providerSlug: "new-school" }, extra).join()).toContain("isn't on an official list");
    const copy = [add("providers/nj/new-school.json", JSON.stringify({ ...provider, slug: "new-school" }))];
    expect(problems({ providerSlug: "new-school" }, copy).join()).toContain("may be one we have");
  });

  it("needs a review of this exact text", () => {
    expect(reviewProblems(listing({}, null).item)).toHaveLength(1);
    expect(reviewProblems(listing({}, { reviewed: reviewCode("older text", null) }).item)).toEqual(["it changed after it was reviewed"]);
    expect(reviewProblems(listing({}, { agrees: false, problems: ["wrong campus"] }).item)).toEqual(["the review found: wrong campus"]);
  });

  it("can't be published along with anything else", () => {
    const existing = { path: "data/programs/nj/other.json", before: "{}", after: "{}" };
    const code = add("../lib/publish/rules.ts", "");
    expect(listing({}, {}, [existing, code]).rest).toEqual([existing, code]);
    // A review for something that isn't here, and a provider nobody uses.
    const stray = [add("reviews/other.json", "{}"), add("providers/nj/unused.json", "{}")];
    expect(listing({}, {}, stray).rest).toEqual(stray);
  });
});

describe("a review", () => {
  it("can't agree and still have a no or a problem", () => {
    const good = review("x");
    expect(reviewSchema.safeParse(good).success).toBe(true);
    expect(reviewSchema.safeParse({ ...good, problems: ["cost differs"] }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...good, answers: { ...good.answers, relevant: false } }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...good, agrees: false }).success).toBe(false);
  });
});

describe("checking the pages again", () => {
  const allText = json.sources.map(({ excerpt }: { excerpt: string }) => excerpt).join("\n");
  const links = json.sources.map(({ url }: { url: string }) => url).concat(json.howToApply.url);
  const web =
    (text = allText, moved?: string): GetPage =>
    async (url) => ({ ok: true, page: { url: moved ?? url, text, links }, validators: { etag: null, lastModified: null } });
  const check = async (getPage: GetPage, reviewed: Partial<Review> = {}) => {
    const { item, site } = listing({}, reviewed);
    return pageProblems(item, site, getPage, [], "2027-01-05");
  };

  it("passes when both readings hold up", async () => {
    expect(await check(web())).toEqual([]);
  });
  it("fails if the page no longer says it, or can't be read", async () => {
    expect((await check(web("Something else"))).length).toBeGreaterThan(0);
    expect((await check(async () => ({ ok: false, gone: false, reason: "down", status: null }))).length).toBeGreaterThan(0);
  });
  it("fails if the page moved to a site that isn't official", async () => {
    expect((await check(web(allText, "https://squatter.example.net/"))).join()).toContain("isn't an official site");
  });
  it("fails if the reviewer left out a fact", async () => {
    const found = await check(web(), { sources: json.sources.slice(1) });
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((problem) => problem.startsWith("with the reviewer's sources"))).toBe(true);
  });
});

describe("a day's listings", () => {
  it("stop at the limit, and while publishing is paused", () => {
    expect(batchProblems(15, 0, false, "2027-01-05")).toEqual([]);
    expect(batchProblems(15, 1, false, "2027-01-05")).toHaveLength(1);
    expect(batchProblems(6, 0, false, "2027-06-05")).toHaveLength(1);
    expect(batchProblems(1, 0, true, "2027-01-05")).toHaveLength(1);
    expect(batchProblems(0, 0, false, "2027-01-05")).toHaveLength(1);
  });
});

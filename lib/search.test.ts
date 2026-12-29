import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRepository } from "./data/repository";
import { buildSearchIndex } from "./data/search-index";
import {
  NO_FILTERS,
  PAGE_SIZE,
  correctSearch,
  exploreUrl,
  filterOptions,
  isConfirmedFit,
  paginate,
  readFilters,
  readPage,
  readSort,
  searchFields,
  searchPrograms,
  similarPrograms,
  sortPrograms,
  type Filters,
  type ProgramSummary,
} from "./search";

const TODAY = "2027-05-01";

const base: ProgramSummary = {
  slug: "base",
  title: "Welding Basics",
  summary: "Learn to weld.",
  category: "trade_school",
  dualEnrollment: false,
  trades: [{ key: "welding", name: "Welding", group: "skilled-trades" }],
  provider: "Peña Institute",
  cost: "free",
  priceUsd: 0,
  format: "in_person",
  county: "Essex",
  minAge: 16,
  maxAge: 19,
  grades: null,
  needsDiploma: null,
  leftSchoolOnly: false,
  isOpen: true,
  deadlines: ["2027-05-15"],
  price: "Free",
  priceNote: null,
  applications: "Open now",
  keyFact: null,
  who: "Ages 16 to 19",
  starts: null,
  location: "Newark, NJ · In person",
  verified: null,
};

const matches = (filters: Partial<Filters>, changes: Partial<ProgramSummary> = {}) =>
  searchPrograms([{ ...base, ...changes }], { ...NO_FILTERS, ...filters }, TODAY).length === 1;

describe("searchPrograms", () => {
  it.each<[Partial<Filters>, Partial<Filters>]>([
    [{ path: "trade_school" }, { path: "pre_college" }],
    [{ path: "trades" }, { path: "apprenticeship" }],
    [{ trade: "welding" }, { trade: "electrical" }],
    [{ cost: "free" }, { cost: "paid" }],
    [{ county: "Essex" }, { county: "Bergen" }],
    [{ format: "in_person" }, { format: "online" }],
    [{ age: "16" }, { age: "15" }],
    [{ age: "19" }, { age: "20" }],
    [{ cost: "free", age: "17" }, { cost: "free", age: "21" }],
  ])("%o matches and %o doesn't", (yes, no) => {
    expect(matches(yes)).toBe(true);
    expect(matches(no)).toBe(false);
  });

  it.each(["WELD", "welding newark", "essex county", "pena", "trade school", " weld  basics "])(
    "finds %j",
    (q) => expect(matches({ q })).toBe(true),
  );

  it("filters and finds dual enrollment, which is also pre-college", () => {
    const dual = { category: "pre_college", dualEnrollment: true } as const;
    expect(matches({ path: "dual_enrollment" }, dual)).toBe(true);
    expect(matches({ path: "pre_college" }, dual)).toBe(true);
    expect(matches({ q: "concurrent enrollment" }, dual)).toBe(true);
    expect(matches({ path: "dual_enrollment" }, { category: "pre_college" })).toBe(false);
    const paths = (changes: Partial<ProgramSummary>) =>
      filterOptions([{ ...base, ...changes }]).path.map(({ value }) => value);
    expect(paths(dual)).toEqual(["pre_college", "dual_enrollment"]);
    expect(paths({ category: "pre_college" })).toEqual(["pre_college"]);
  });

  it("shows vocational high schools as training, only to people still in school", () => {
    const school = { category: "vocational_high_school", minAge: null, maxAge: null } as const;
    expect(matches({ path: "vocational_high_school" }, school)).toBe(true);
    expect(matches({ path: "trades", school: "in_school" }, school)).toBe(true);
    expect(matches({ school: "finished" }, school)).toBe(false);
    expect(matches({ q: "vocational high school" }, school)).toBe(true);
  });

  it.each(["welder", "welders", "welding classes in newark", "construction free", "fabrication"])(
    "understands %j",
    (q) => expect(matches({ q }, { trades: [...base.trades, { key: "carpentry", name: "Carpentry", group: "skilled-trades" }] })).toBe(true),
  );

  it.each(["it", "car", "art", "rn", "ear"])("doesn't find %j inside other words", (q) => {
    const text = { title: "Career Start", summary: "It starts with learning a trade. It's hard." };
    expect(matches({ q }, text)).toBe(false);
  });

  it("finds IT programs", () => {
    expect(matches({ q: "it" }, { trades: [{ key: "it", name: "IT certifications", group: "tech" }] })).toBe(true);
  });

  it("needs every word to match", () => {
    expect(matches({ q: "welding camden" })).toBe(false);
  });

  it("keeps programs with unknown ages, but not ones with other unknown facts", () => {
    expect(matches({ age: "14" }, { minAge: null, maxAge: null })).toBe(true);
    expect(matches({ age: "20" }, { minAge: null })).toBe(false);
    expect(matches({ cost: "free" }, { cost: null })).toBe(false);
    expect(matches({ county: "Essex" }, { county: null })).toBe(false);
  });

  it.each([
    [["2027-05-01"], true], // today
    [["2027-05-31"], true], // 30 days away
    [["2027-06-01"], false],
    [["2027-04-30"], false], // already passed
    [["2027-04-30", "2027-05-20"], true],
    [[], false],
  ])("deadline soon with %o: %s", (deadlines, expected) => {
    expect(matches({ deadline: "soon" }, { deadlines })).toBe(expected);
  });

  it("open now leaves out programs whose last deadline has passed", () => {
    expect(matches({ deadline: "open" })).toBe(true);
    expect(matches({ deadline: "open" }, { deadlines: [] })).toBe(true);
    expect(matches({ deadline: "open" }, { deadlines: ["2027-04-30"] })).toBe(false);
    expect(matches({ deadline: "open" }, { isOpen: false })).toBe(false);
  });

  it("filters by a whole group of fields", () => {
    expect(matches({ trade: "skilled-trades" })).toBe(true);
    expect(matches({ trade: "healthcare" })).toBe(false);
  });

  it.each<[string, Partial<ProgramSummary>, string]>([
    // Which of in school, finished, left it shows for, and which are confirmed.
    ["needs a diploma", { needsDiploma: true }, "finished!"],
    ["needs no diploma", { needsDiploma: false }, "in_school! finished! left!"],
    ["doesn't say", { needsDiploma: null }, "in_school finished left"],
    ["pre-college", { category: "pre_college" }, "in_school!"],
    ["for some grades", { grades: [11, 12] }, "in_school!"],
    ["for people who left school", { needsDiploma: false, leftSchoolOnly: true }, "left!"],
  ])("school filter: %s", (_name, changes, expected) => {
    const shown = ["in_school", "finished", "left"].filter((school) => matches({ school }, changes));
    const program = { ...base, ...changes };
    const text = shown.map((school) => school + (isConfirmedFit(program, { ...NO_FILTERS, school }) ? "!" : ""));
    expect(text.join(" ")).toBe(expected);
  });
});

it("only counts an age as confirmed if the program posts a youngest age", () => {
  const at16 = { ...NO_FILTERS, age: "16" };
  expect(isConfirmedFit({ ...base, minAge: 14, maxAge: null }, at16)).toBe(true);
  expect(isConfirmedFit({ ...base, minAge: null, maxAge: 24 }, at16)).toBe(false);
});

describe("correctSearch", () => {
  it.each([
    ["wielding", "welding"],
    ["weldign newark", "welding newark"],
    ["wilding", "welding"],
    ["xelding", null],
    ["welding", null], // nothing to fix
    ["zzzzzz", null],
    ["law", null], // too short to guess
  ])("%j becomes %j", (q, fixed) => expect(correctSearch([base], q)).toBe(fixed));
});

describe("searchFields", () => {
  const fields = [
    { key: "heavy-equipment", name: "Heavy equipment operation", group: "skilled-trades" },
    { key: "culinary", name: "Culinary", group: "beauty-and-food" },
  ];
  it.each([["crane", "heavy-equipment"], ["chef", "culinary"], ["", undefined], ["law", undefined]])(
    "%j finds %j",
    (q, key) => expect(searchFields(fields, q)[0]?.key).toBe(key),
  );
});

describe("similarPrograms", () => {
  const program = (slug: string, changes: Partial<ProgramSummary> = {}) => ({
    ...base,
    slug,
    ...changes,
  });
  const similar = (programs: ProgramSummary[]) =>
    similarPrograms(programs, "this").map(({ slug }) => slug);

  it("picks the same trade, with the same type and county first", () => {
    const programs = [
      program("this"),
      program("other-type", { category: "apprenticeship" }),
      program("other-trade", { trades: [{ key: "hvac", name: "HVAC", group: "skilled-trades" }] }),
      program("closed", { applications: "Closed right now" }),
      program("other-county", { county: "Bergen" }),
      program("closest"),
    ];
    expect(similar(programs)).toEqual(["closest", "other-county", "other-type"]);
  });

  it("puts free ones first when this one charges", () => {
    const paid = { cost: "paid" } as const;
    const programs = [program("this", paid), program("paid", paid), program("free", { category: "apprenticeship", county: null })];
    expect(similar(programs)).toEqual(["free", "paid"]);
  });

  it("picks the same group when nothing shares the trade", () => {
    const trades = [{ key: "masonry", name: "Masonry", group: "skilled-trades" }];
    const nurse = [{ key: "cna", name: "CNA", group: "healthcare" }];
    expect(similar([program("this", { trades }), program("nurse", { trades: nurse }), program("weld")])).toEqual(["weld"]);
  });

  it("picks the same type when there's no trade", () => {
    const college: Partial<ProgramSummary> = { category: "pre_college", trades: [] };
    const programs = [program("this", college), program("trade"), program("college", college)];
    expect(similar(programs)).toEqual(["college"]);
  });
});

describe("sortPrograms", () => {
  const none: Partial<ProgramSummary> = { deadlines: [], isOpen: false, applications: null, keyFact: null };
  const programs: ProgramSummary[] = [
    { ...base, ...none, slug: "a", title: "Welding", priceUsd: null },
    { ...base, ...none, slug: "b", title: "Plumbing", isOpen: true, priceUsd: 900 },
    { ...base, ...none, slug: "c", title: "Carpentry", deadlines: ["2027-04-01", "2027-05-02"], priceUsd: 0 },
    { ...base, ...none, slug: "d", title: "Heating", keyFact: "Apply by Mid-June", priceUsd: 50 },
    { ...base, ...none, slug: "e", title: "Roofing", deadlines: ["2027-05-01"], priceUsd: null },
    { ...base, ...none, slug: "f", title: "Tiling", deadlines: ["2027-04-30"], priceUsd: 60 },
  ];

  it.each([
    // Dates first, whatever the price. Then open, a rough date, and no or passed dates.
    ["deadline", "ecbdaf"],
    ["price", "cdfbae"], // no known price comes last
    ["name", "cdbefa"],
  ] as const)("by %s", (sort, order) => {
    expect(sortPrograms(programs, sort, TODAY).map(({ slug }) => slug).join("")).toBe(order);
  });
});

describe("URLs", () => {
  const options = filterOptions([base]);

  it("survives a round trip", () => {
    const filters = {
      q: "a & b", path: "trade_school", trade: "welding", cost: "free",
      age: "16", school: "in_school", county: "Essex", format: "in_person", deadline: "soon",
    };
    const url = new URL(exploreUrl(filters, "price", 3), "https://example.com");
    expect(readFilters(url.searchParams, options)).toEqual(filters);
    expect(readPage(url.searchParams.get("page"))).toBe(3);
    expect(readSort(url.searchParams.get("sort"))).toBe("price");
    expect(readSort("toString")).toBe("deadline");
  });

  it("leaves out anything not set", () => {
    expect(exploreUrl(NO_FILTERS)).toBe("/explore");
  });

  it("ignores values we don't offer", () => {
    const params = new URLSearchParams("path=x&trade=x&cost=paid&age=99&school=toString&county=x&format=x&deadline=x");
    expect(readFilters(params, options)).toEqual(NO_FILTERS);
  });

  it.each([[null, 1], ["2", 2], ["0", 1], ["-1", 1], ["1.5", 1], ["abc", 1]])(
    "page %j is %i",
    (value, expected) => expect(readPage(value)).toBe(expected),
  );
});

describe("paginate", () => {
  const items = Array.from({ length: PAGE_SIZE * 2 + 1 }, (_, i) => i);

  it("splits items and stops at the last page", () => {
    expect(paginate(items, 1).items).toHaveLength(PAGE_SIZE);
    expect(paginate(items, 3)).toEqual({ items: [PAGE_SIZE * 2], page: 3, pageCount: 3 });
    expect(paginate(items, 99).page).toBe(3);
    expect(paginate([], 1)).toEqual({ items: [], page: 1, pageCount: 1 });
  });
});

describe("buildSearchIndex", () => {
  const examples = (today: string) =>
    buildSearchIndex(createRepository(path.join(__dirname, "../data/_examples"), today));

  it("lists closed programs last and leaves out drafts", async () => {
    expect((await examples(TODAY)).map((p) => p.slug)).toEqual([
      "example-electrical-pre-apprenticeship",
      "example-summer-college-program",
    ]);
  });

  it("drops deadlines that have passed", async () => {
    expect((await examples("2027-05-15"))[0].deadlines).toEqual(["2027-05-15"]);
    expect((await examples("2027-05-16")).flatMap((p) => p.deadlines)).toEqual([]);
  });

  it("shows how long ago each program was verified", async () => {
    const levels = async (today: string) =>
      (await examples(today)).map((p) => p.verified?.level);
    expect(await levels("2026-12-27")).toEqual(["fresh", "fresh"]);
    expect(await levels("2027-03-01")).toEqual(["stale", "stale"]);
  });

  it("offers only choices that match a program", async () => {
    const options = filterOptions(await examples(TODAY));
    expect(options.trade).toEqual([
      { value: "electrical", label: "Electrical", under: "Skilled trades" },
    ]);
    expect(options.cost.map((o) => o.label)).toEqual(["Get paid to learn", "Low cost"]);
  });
});

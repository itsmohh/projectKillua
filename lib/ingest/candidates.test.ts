import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  candidateSchema,
  checkCandidates,
  readCandidates,
  writeCandidates,
  type Candidate,
} from "../data/candidates";
import { readTrades } from "../data/reference";
import { programSchema, providerSchema } from "../data/schema";
import { parseCsv } from "./csv";
import { findSchool, readAwards, readSchools } from "./ipeds";
import { applyDecisions, findLeads } from "./leads";
import { providerKey } from "./names";
import * as scorecard from "./scorecard";
import * as tpr from "./training-provider-results";
import { readRows } from "./xlsx";

const TODAY = "2026-12-26";
const trades = readTrades();

const row = (changes: Record<string, string> = {}) => ({
  d101_eligible_training_provider: "Test Tech  Newark  PCS",
  d105_program_name: "Welding  Basics",
  d107_program_url: "http://someone-else.example",
  d110_cip_code: "48.050800000000002",
  d111_non_wioa_tuition_cost: "450",
  d117_program_soc_occupation_1: "51-4121",
  d118_program_soc_occupation_2: "",
  d119_program_soc_occupation_3: "",
  address: "1 Main Street Suite 2",
  city: "Newark",
  state: "NJ",
  zip: "7102",
  ...changes,
});
const fromRows = (...rows: Record<string, string>[]) =>
  tpr.findTradePrograms(rows, trades, [], TODAY);

const school = (changes: object = {}) => ({
  id: 123,
  "school.name": "Test Tech-Newark",
  "school.city": "Newark",
  "school.zip": "07102",
  "school.school_url": "www.testtech.example/",
  "latest.programs.cip_4_digit": [
    {
      code: "4805",
      title: "Precision Metal Working.",
      credential: { level: 1, title: "Undergraduate Certificate or Diploma" },
      counts: { ipeds_awards2: 12 },
    },
  ],
  ...changes,
});
const fromSchools = (...schools: ReturnType<typeof school>[]) =>
  scorecard.findTradePrograms(schools, trades, new Map([["123-1", ["51.3901"]], ["124-1", ["51.3902"]], ["124-2", ["51.0904"]]]), TODAY);

describe("readRows", () => {
  it("reads shared and inline text, numbers, entities and empty cells", () => {
    const file = zipSync({
      "xl/sharedStrings.xml": strToU8(
        "<sst><si><t>name</t></si><si><t>cost</t></si><si><r><t>A &amp; </t></r><r><t xml:space=\"preserve\">B&#39;s</t></r></si></sst>",
      ),
      "xl/worksheets/sheet1.xml": strToU8(
        '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>note</t></is></c></row>' +
          '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" s="1"/><c r="C2" t="str"><v>x</v></c></row>' +
          '<row r="3"><c r="B3"><v>4.5</v></c></row></sheetData>',
      ),
    });
    expect([...readRows(file)]).toEqual([
      { name: "A & B's", cost: "", note: "x" },
      { name: "", cost: "4.5", note: "" },
    ]);
  });
});

describe("TrainingProviderResults.gov", () => {
  it("says whether the job code, the program code or both matched", () => {
    const [both, socOnly, cipOnly, mixed] = fromRows(
      row({ d105_program_name: "Both" }),
      row({ d105_program_name: "Job", d110_cip_code: "" }),
      row({ d105_program_name: "Program", d117_program_soc_occupation_1: "" }),
      row({ d105_program_name: "Mixed", d110_cip_code: "46.030200000000001" }),
    );
    expect(both.trades).toEqual({ welding: ["soc", "cip"] });
    expect(socOnly.trades).toEqual({ welding: ["soc"] });
    expect(cipOnly.trades).toEqual({ welding: ["cip"] });
    expect(mixed.trades).toEqual({ electrical: ["cip"], welding: ["soc"] });
  });

  it("joins a program that's in the file twice", () => {
    const found = fromRows(row(), row({ d110_cip_code: "46.0302", d117_program_soc_occupation_1: "" }));
    expect(found).toHaveLength(1);
    expect(found[0].trades).toEqual({ welding: ["soc", "cip"], electrical: ["cip"] });
    expect(found[0].codes.cip).toEqual(["48.0508", "46.0302"]);
  });

  it("keeps New Jersey programs with one of our codes", () => {
    const found = fromRows(
      row(),
      row({ d105_program_name: "PA", state: "PA" }),
      row({
        d105_program_name: "Nursing",
        d110_cip_code: "51.3801",
        d117_program_soc_occupation_1: "29-1141",
      }),
      row({ d105_program_name: "Blank", d110_cip_code: "", d117_program_soc_occupation_1: "" }),
      row({
        d105_program_name: "Second code",
        d110_cip_code: "",
        d117_program_soc_occupation_1: "",
        d118_program_soc_occupation_2: "47-211100",
      }),
    );
    expect(found.map((c) => [c.title, Object.keys(c.trades)])).toEqual([
      ["Welding Basics", ["welding"]],
      ["Second code", ["electrical"]],
    ]);
    expect(found[0].codes.cip).toEqual(["48.0508"]);
    expect(found[0].provider.zip).toBe("07102");
  });

  it("is always discovery only, and leaves out the unreliable links and costs", () => {
    const [candidate] = fromRows(row());
    expect(candidate.discoveryOnly).toBe(true);
    expect(JSON.stringify(candidate)).not.toMatch(/someone-else|450/);
    expect(candidateSchema.safeParse({ ...candidate, discoveryOnly: false }).success).toBe(false);
  });

  it("stops if the file is empty or its columns change", () => {
    expect(() => fromRows()).toThrow("no rows");
    expect(() => fromRows({ state: "NJ" })).toThrow("columns changed");
  });
});

describe("College Scorecard", () => {
  it("finds programs by the first four digits of our codes", () => {
    const [candidate] = fromSchools(school());
    expect(candidate).toMatchObject({
      id: "123-4805-1",
      trades: { welding: ["cip"] },
      recentAwards: 12,
      provider: { website: "https://www.testtech.example/", ipedsUnitId: "123" },
    });
  });

  it("skips other programs and the very broad 15.06", () => {
    const program = school()["latest.programs.cip_4_digit"][0];
    expect(
      fromSchools(
        school({
          "latest.programs.cip_4_digit": [
            { ...program, code: "1506" },
            { ...program, code: "5138" },
          ],
        }),
        school({ "latest.programs.cip_4_digit": null as never }),
      ),
    ).toEqual([]);
  });

  it("needs an award in our exact code when four digits aren't enough", () => {
    const [program] = school()["latest.programs.cip_4_digit"];
    const nursing = { "latest.programs.cip_4_digit": [{ ...program, code: "5139" }] };
    // School 123 awards practical nursing only. School 124 awards nursing assistant.
    const found = fromSchools(school(nursing), school({ id: 124, ...nursing }));
    expect(found.map(({ id, trades }) => [id, trades])).toEqual([
      ["123-5139-1", { "practical-nursing": ["cip"] }],
      ["124-5139-1", { cna: ["cip"] }],
    ]);
  });

  it("skips degrees where only certificates fit", () => {
    const [program] = school()["latest.programs.cip_4_digit"];
    const degree = { ...program, credential: { level: 2, title: "Associate's Degree" } };
    const programs = [{ ...degree, code: "5109" }, { ...degree, code: "1109" }, { ...program, code: "1109" }];
    const found = fromSchools(school({ id: 124, "latest.programs.cip_4_digit": programs }));
    expect(found.map(({ id }) => id)).toEqual(["124-1109-1"]);
  });

  it("reads every page, and stops if some are missing", async () => {
    const pages = (...sizes: number[]) => async (page: number) => ({
      metadata: { total: 3, page, per_page: 2 },
      results: Array(sizes[page] ?? 0).fill(school()),
    });
    expect(await scorecard.fetchSchools(pages(2, 1))).toHaveLength(3);
    await expect(scorecard.fetchSchools(pages(2, 0))).rejects.toThrow("Got 2 of 3");
  });
});

describe("parseCsv", () => {
  it("reads quotes, commas, line breaks and empty cells", () => {
    expect(parseCsv('\uFEFFa,b,c\r\n"x, ""y""",,"two\nlines"\r\n1,2,\r\n')).toEqual([
      { a: 'x, "y"', b: "", c: "two\nlines" },
      { a: "1", b: "2", c: "" },
    ]);
  });
});

describe("federal school IDs", () => {
  const file = (rows: string) =>
    zipSync({
      "HD2024.csv": strToU8(
        `UNITID,INSTNM,IALIAS,ADDR,CITY,STABBR,ZIP\n${rows}`,
      ),
    });
  const schools = readSchools(
    file(
      [
        "1,Adult Education-BCTS,Bergen Technical Schools | BCTS,190 Oak Avenue,Hackensack,NJ,07601-6637",
        "2,Middle College, ,2600 Wood Ave,Edison,NJ,08837",
        "3,Other School, ,2600 Wood Ave,Edison,NJ,08837",
        "4,Twin Academy, ,1 A St,Trenton,NJ,08601",
        "5,Twin Academy, ,2 B St,Trenton,NJ,08601",
        "6,Far School, ,1 C St,Easton,PA,18042",
      ].join("\n"),
    ),
  );
  const find = (name: string, address: string, city: string, zip: string | null = null) =>
    findSchool({ name, address, city, zip }, schools)?.unitId ?? null;

  it("keeps only New Jersey schools, and stops if there are none", () => {
    expect(schools.map((s) => s.unitId)).toEqual(["1", "2", "3", "4", "5"]);
    expect(() => readSchools(file("6,Far School, ,1 C St,Easton,PA,18042"))).toThrow("no New Jersey");
  });

  it("finds a school by another of its names", () => {
    expect(find("Bergen Technical School  Hackensack WIOA Title 2", "", "Hackensack")).toBe("1");
  });

  it("finds a renamed school at the same address", () => {
    expect(find("Middle County College", "2600 Wood Avenue", "Edison", "08818")).toBe("2");
  });

  it("doesn't guess", () => {
    // Same building but another name, a name in another city, and two that fit.
    expect(find("New Tenant", "2600 Wood Avenue", "Edison", "08837")).toBeNull();
    expect(find("Middle College", "9 Elm Street", "Newark")).toBeNull();
    expect(find("Twin Academy", "1 A Street", "Trenton")).toBeNull();
  });
});

describe("readAwards", () => {
  const zip = (files: Record<string, string>) =>
    zipSync(Object.fromEntries(Object.entries(files).map(([name, rows]) => [name, strToU8(`UNITID,CIPCODE,AWLEVEL\n${rows}`)])));

  it("keeps our schools' certificates and associate degrees, from the revised file", () => {
    const rows = '1,"51.3902",2\n1,"51.3902",20\n1,"51.0904",3\n1,"51.0904",5\n9,"51.3902",2';
    const awards = readAwards(zip({ "C2024_a.csv": '1,"12.0401",2', "C2024_a_RV.csv": rows }), new Set(["1"]));
    expect([...awards]).toEqual([["1-1", ["51.3902"]], ["1-2", ["51.0904"]]]);
  });

  it("stops if the file is empty or has none of our schools", () => {
    expect(() => readAwards(zip({}), new Set(["1"]))).toThrow("no data");
    expect(() => readAwards(zip({ "c2024_a.csv": '9,"51.3902",2' }), new Set(["1"]))).toThrow("none of our schools");
  });
});

describe("providerKey", () => {
  it.each([
    ["Lincoln Technical Institute  S. Plainfield  PCS", "South Plainfield", "Lincoln Technical Institute-South Plainfield", "South Plainfield"],
    ["National Career Institute  East Orange  PCS", "Eastorange", "National Career Institute", "East Orange"],
    ["Eastwick College  Nutley Campus", "Nutley", "Eastwick College-Nutley", "Nutley"],
    ["Camden County College  Continuing Education", "Blackwood", "Camden County College", "BLACKWOOD"],
  ])("%s matches", (a, cityA, b, cityB) => {
    expect(providerKey(a, cityA)).toBe(providerKey(b, cityB));
  });

  it("keeps campuses in different cities apart", () => {
    expect(providerKey("Fortis Institute-Wayne", "Wayne")).not.toBe(
      providerKey("Fortis Institute-Lawrenceville", "Lawrenceville"),
    );
  });
});

describe("findLeads", () => {
  const provider = (changes: object) =>
    providerSchema.parse({
      slug: "test-tech", name: "Other name", type: "private_school", state: "NJ", sources: [], ...changes,
    });
  const program = programSchema.parse({
    slug: "listed", status: "draft", sponsored: false, title: "Welding", providerSlug: "test-tech",
    trades: ["welding"], location: {}, eligibility: {}, cost: {}, howToApply: {}, sources: [],
  });
  const candidates = [...fromRows(row()), ...fromSchools(school())];

  it("joins the same provider and trade from both sources", () => {
    const leads = findLeads(candidates, [], []);
    expect(leads).toHaveLength(1);
    expect(leads[0].candidates).toHaveLength(2);
    expect(leads[0]).toMatchObject({ provider: "Test Tech-Newark", providerSlug: null, programSlugs: [] });
  });

  it("joins different names with the same school ID", () => {
    const [found] = fromRows(row({ d101_eligible_training_provider: "Old Name" }));
    found.provider.ipedsUnitId = "123";
    expect(findLeads([found, ...fromSchools(school())], [], [])).toHaveLength(1);

    // A trade only one source has still gets the school's one name and website.
    found.trades = { plumbing: ["cip"] };
    const leads = findLeads([found, ...fromSchools(school())], [], []);
    expect(leads.map((lead) => [lead.trade, lead.provider, lead.website])).toEqual([
      ["welding", "Test Tech-Newark", "https://www.testtech.example/"],
      ["plumbing", "Test Tech-Newark", "https://www.testtech.example/"],
    ]);
  });

  it.each([
    ["school ID", { externalIds: { ipedsUnitId: "123" } }],
    ["name and city", { name: "Test Tech", city: "Newark" }],
  ])("matches a listing we have by %s", (_name, changes) => {
    const [lead] = findLeads(candidates, [provider(changes)], [program]);
    expect(lead).toMatchObject({ providerSlug: "test-tech", programSlugs: ["listed"] });
  });

  it("still shows a new trade at a provider we have", () => {
    const leads = findLeads(candidates, [provider({ externalIds: { ipedsUnitId: "123" } })], [
      { ...program, trades: ["plumbing"] },
    ]);
    expect(leads[0].programSlugs).toEqual([]);
  });
});

describe("applyDecisions", () => {
  const leads = findLeads(
    fromRows(
      row({ d110_cip_code: "46.0302" }),
      row({ d101_eligible_training_provider: "Other  Trenton  PCS", city: "Trenton" }),
    ),
    [],
    [],
  );
  const about = { provider: "Test Tech", city: "Newark", decidedOn: TODAY };

  it("drops excluded leads, for one trade or all of them", () => {
    const kept = (trade?: string) =>
      applyDecisions(leads, { exclude: [{ ...about, trade, reason: "Test" }], notDuplicates: [] })
        .kept.map((lead) => `${lead.city} ${lead.trade}`);
    expect(kept()).toEqual(["Trenton welding"]);
    expect(kept("welding")).toEqual(["Newark electrical", "Trenton welding"]);
  });

  it("stops asking about providers a person checked", () => {
    const { kept, toCheck } = applyDecisions(leads, { exclude: [], notDuplicates: [about] });
    expect(kept).toHaveLength(3);
    expect(toCheck.map((lead) => lead.city)).toEqual(["Trenton"]);
  });
});

describe("writeCandidates", () => {
  let dir: string;
  beforeEach(() => (dir = mkdtempSync(path.join(tmpdir(), "candidates-"))));
  afterEach(() => rmSync(dir, { recursive: true }));

  const make = (count: number, changes: Partial<Candidate> = {}) =>
    Array.from({ length: count }, (_, i) => ({ ...fromRows(row())[0], id: `c-${i}`, ...changes }));
  const save = (candidates: Candidate[]) =>
    writeCandidates("training-provider-results", candidates, dir);

  it("adds, changes and removes, and leaves the rest alone", () => {
    expect(save(make(4))).toEqual({ added: 4, changed: 0, removed: 0, unchanged: 0 });

    const next = make(3).map((c) => ({ ...c, record: { ...c.record, retrievedAt: "2027-01-01" } }));
    next[0].title = "New title";
    expect(save(next)).toEqual({ added: 0, changed: 1, removed: 1, unchanged: 2 });
    expect(readCandidates(dir).map((c) => c.record.retrievedAt)).toEqual(["2027-01-01", TODAY, TODAY]);
  });

  it("saves nothing after a sudden drop", () => {
    save(make(4));
    expect(() => save(make(1))).toThrow("Nothing was saved");
    expect(readCandidates(dir)).toHaveLength(4);
  });

  it("notices files that are broken or misnamed", () => {
    save(make(3));
    const folder = path.join(dir, "training-provider-results");
    const [a, b] = readdirSync(folder);
    writeFileSync(path.join(folder, "other.json"), readFileSync(path.join(folder, b)));
    writeFileSync(path.join(folder, a), "{");
    expect(checkCandidates(dir)).toHaveLength(2);
  });
});

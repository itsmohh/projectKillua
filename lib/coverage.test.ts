import path from "node:path";
import { describe, expect, it } from "vitest";
import { coverageReport, findCoverage } from "./coverage";
import { readDataFiles } from "./data/files";
import { programSchema, providerSchema, type Program, type Provider } from "./data/schema";
import {
  CATEGORY_KEYS,
  checkUniverse,
  type CategoryKey,
  type Checks,
  type Institution,
  type Universe,
} from "./data/universe";

const EXAMPLES = path.join(__dirname, "../data/_examples");
const [exampleProgram] = readDataFiles(EXAMPLES, "programs").map((f) => programSchema.parse(JSON.parse(f.text)));
const [exampleProvider] = readDataFiles(EXAMPLES, "providers").map((f) => providerSchema.parse(JSON.parse(f.text)));

const program = (slug: string, providerSlug: string, changes: Partial<Program> = {}): Program => ({
  ...exampleProgram,
  slug,
  providerSlug,
  status: "published",
  ...changes,
});
const provider = (slug: string, ipedsUnitId?: string): Provider => ({
  ...exampleProvider,
  slug,
  externalIds: ipedsUnitId ? { ipedsUnitId } : {},
});
const place = (id: string, changes: Partial<Institution> = {}): Institution => ({
  id,
  name: id,
  city: null,
  counties: ["Essex"],
  website: null,
  ...changes,
});
function universe(lists: Partial<Record<CategoryKey, Institution[]>>, checks: Partial<Checks> = {}): Universe {
  return {
    lists: Object.fromEntries(
      CATEGORY_KEYS.map((key) => [key, { sources: [], notes: [], institutions: lists[key] ?? [] }]),
    ) as unknown as Universe["lists"],
    checks: { links: {}, checks: {}, ...checks },
  };
}
const check = (status: Checks["checks"][string]["status"]) => ({ status, note: "Why", checkedOn: "2026-12-28" });

describe("findCoverage", () => {
  it("works out listed and draft from our listings", () => {
    const rows = findCoverage(
      universe(
        { "county-colleges": [place("ipeds-1"), place("ipeds-2"), place("ipeds-3"), place("ipeds-4")] },
        { links: { "ipeds-2": { providers: ["b"] } }, checks: { "ipeds-1": check("blocked"), "ipeds-3": check("blocked") } },
      ),
      [provider("a", "1"), provider("b")],
      [
        program("one", "a"),
        program("two", "a", { status: "closed" }),
        program("three", "a", { status: "draft" }),
        program("four", "a", { status: "archived" }),
        program("five", "b", { status: "draft" }),
      ],
    );
    expect(rows.map(({ status, listed, drafts }) => [status, listed.length, drafts])).toEqual([
      ["listed", 2, 1],
      ["draft", 0, 1],
      ["blocked", 0, 0],
      ["not_checked", 0, 0],
    ]);
  });

  it("counts only programs of the category's kind", () => {
    const rows = findCoverage(
      universe({ colleges: [place("ipeds-1")] }),
      [provider("a", "1")],
      [program("one", "a", { category: "trade_school" })],
    );
    expect(rows[0].status).toBe("not_checked");
  });
});

describe("coverageReport", () => {
  const report = (...args: Parameters<typeof universe>) =>
    coverageReport(universe(...args), [provider("a", "1")], [program("one", "a", { category: "apprenticeship" })]);

  it("leaves places with no program out of the percentage", () => {
    const lines = report(
      { "county-colleges": [place("ipeds-1"), place("x"), place("y")] },
      { checks: { x: check("no_program") } },
    );
    expect(lines).toContain("| County colleges | 3 | 50% | 1 | 1 | 0 | 0 | 1 | 1 |");
    expect(lines.find((line) => line.startsWith("| Essex |"))).toMatch(/^\| Essex \| 50% \| – \| 1\/2 \|/);
  });

  it("counts a place in every county it serves", () => {
    const lines = report({ "county-colleges": [place("ipeds-1", { counties: ["Salem", "Cumberland"] })] });
    for (const county of ["Salem", "Cumberland"]) {
      expect(lines.find((line) => line.startsWith(`| ${county} |`))).toContain("| 100% |");
    }
  });

  it("keeps seminaries and non-union sponsors out of the county figure", () => {
    const lines = report({
      "apprenticeship-sponsors": [place("ipeds-1", { kind: "union" }), place("company")],
      colleges: [place("seminary", { kind: "seminary" })],
    });
    expect(lines).toContain("| Essex | 100% | – | – | – | – | – | – | 1/1 | 0/1 |");
  });
});

describe("employers", () => {
  it("have a line for each kind, and one county column", () => {
    const lines = coverageReport(
      universe({ "youth-employers": [place("hospital-a", { kind: "hospital" }), place("ymca-b", { kind: "ymca" })] }),
      [],
      [],
    );
    expect(lines).toContain("| Employers: Hospitals | 1 | 0% | 0 | 0 | 0 | 0 | 0 | 1 |");
    expect(lines).toContain("| Employers: YMCAs | 1 | 0% | 0 | 0 | 0 | 0 | 0 | 1 |");
    expect(lines.find((line) => line.startsWith("| Essex |"))).toContain("| 0/2 |");
  });

  it("all need a kind", () => {
    expect(checkUniverse(universe({ "youth-employers": [place("a"), place("b", { kind: "museum" })] }), [], [])).toEqual([
      "universe/youth-employers.json: a needs a kind of employer",
    ]);
  });
});

describe("checkUniverse", () => {
  it("finds repeated places, checks for unknown places and links to missing files", () => {
    const errors = checkUniverse(
      universe(
        { "county-colleges": [place("one")], colleges: [place("one")] },
        { links: { one: { programs: ["gone"] } }, checks: { nowhere: check("blocked") } },
      ),
      [],
      [],
    );
    expect(errors).toHaveLength(3);
  });
});

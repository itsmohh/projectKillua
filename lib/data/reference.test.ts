import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REFERENCE_DIR, checkReference, openTrades, readAid, readGuide, readLicenses, readTrades, staleReference } from "./reference";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reference-"));
  cpSync(REFERENCE_DIR, dir, { recursive: true });
});
afterEach(() => rmSync(dir, { recursive: true }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests write invalid data on purpose
function edit(name: string, change: (json: any) => void) {
  const json = JSON.parse(readFileSync(path.join(dir, name), "utf8"));
  change(json);
  writeFileSync(path.join(dir, name), JSON.stringify(json));
}

const stale = (records: Partial<Parameters<typeof staleReference>[0]>, today: string) =>
  staleReference({ licenses: {}, aid: [], guides: {}, ...records }, today);

describe("reference data", () => {
  it("is valid and covers the trades and the newer career fields", () => {
    expect(checkReference()).toEqual([]);
    expect(Object.keys(readTrades()).sort()).toEqual([
      "automotive", "cad-drafting", "carpentry", "cna", "construction-laborer",
      "cosmetology", "culinary", "data-analytics", "dental-assistant", "ekg-technician",
      "electrical", "emt", "film-video", "graphic-design", "heavy-equipment",
      "home-health-aide", "hvac", "it", "masonry", "massage-therapy", "medical-assistant",
      "medical-billing", "pharmacy-technician", "phlebotomy", "plumbing",
      "practical-nursing", "sheet-metal", "software", "sterile-processing",
      "surgical-technology", "telecommunications", "veterinary-assistant", "web-design",
      "welding",
    ]);
  });

  it("leaves out fields on hold", () => {
    const { welding, cna } = readTrades();
    expect(openTrades({ welding, cna: { ...cna, onHold: true } })).toEqual({ welding });
  });

  it("needs a name for every job when a field has several", () => {
    edit("trades.json", (json) => delete json.trades.masonry.jobNames["47-2051"]);
    expect(checkReference(dir).join()).toContain("Name every job");
  });

  it("notices a job with no wages", () => {
    edit("occupations.json", (json) => json.occupations.pop());
    expect(checkReference(dir).join()).toContain("Run npm run ingest:bls");
  });

  it("notices wages for a job no trade uses", () => {
    edit("trades.json", (json) => delete json.trades.welding);
    expect(checkReference(dir).join()).toContain("51-4121 isn't used by any trade");
  });

  it("notices a license fact with no source, or a missing trade", () => {
    edit("licenses.json", (json) => {
      json.electrical.sources = [];
      delete json.welding;
    });
    const errors = checkReference(dir).join();
    expect(errors).toContain("electrical: rule has no source");
    expect(errors).toContain("welding is missing");
  });

  it("warns about license rules checked over 30 days ago", () => {
    edit("licenses.json", (json) => (json.electrical.lastVerified = "2027-01-01"));
    const { electrical } = readLicenses(dir);
    expect(stale({ licenses: { electrical } }, "2027-01-31")).toEqual([]);
    expect(stale({ licenses: { electrical } }, "2027-02-01")).toHaveLength(1);
  });

  it("notices an aid fact with no source, and one listed twice", () => {
    edit("aid.json", (json) => {
      json[0].amount = "$5";
      json.push(json[1]);
    });
    const errors = checkReference(dir).join();
    expect(errors).toContain("amount has no source");
    expect(errors).toContain("used more than once");
  });

  it("warns about aid checked over 30 days ago", () => {
    const [aid] = readAid(dir);
    const old = { ...aid, lastVerified: "2027-01-01" };
    expect(stale({ aid: [old] }, "2027-01-31")).toEqual([]);
    expect(stale({ aid: [old] }, "2027-02-01")).toHaveLength(1);
  });

  it("notices an apprenticeship fact with no source, and warns about an old one", () => {
    edit("apprenticeships.json", (json) => (json[0].sources[0].supports = ["other"]));
    expect(checkReference(dir).join()).toContain("what: text has no source");
    const old = { ...readGuide("apprenticeships")[0], lastVerified: "2027-01-01" };
    expect(stale({ guides: { apprenticeships: [old] } }, "2027-01-31")).toEqual([]);
    expect(stale({ guides: { apprenticeships: [old] } }, "2027-02-01")).toHaveLength(1);
  });

  it("rejects a badly formed code", () => {
    edit("trades.json", (json) => (json.trades.welding.cip = { "480508": "Welding" }));
    expect(checkReference(dir).join()).toContain("trades.json");
  });

  it("reports broken JSON instead of crashing", () => {
    writeFileSync(path.join(dir, "trades.json"), "{");
    expect(checkReference(dir)[0]).toContain("reference/trades.json");
  });
});

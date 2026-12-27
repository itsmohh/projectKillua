import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REFERENCE_DIR, checkReference, openTrades, readAid, readLicenses, readTrades, staleReference } from "./reference";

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

describe("reference data", () => {
  it("is valid and covers the trades and the newer career fields", () => {
    expect(checkReference()).toEqual([]);
    expect(Object.keys(readTrades()).sort()).toEqual([
      "automotive", "cad-drafting", "carpentry", "cna", "cosmetology", "culinary",
      "data-analytics", "dental-assistant", "ekg-technician", "electrical", "emt",
      "film-video", "graphic-design", "home-health-aide", "hvac", "it",
      "massage-therapy", "medical-assistant", "medical-billing", "pharmacy-technician",
      "phlebotomy", "plumbing", "practical-nursing", "software", "sterile-processing",
      "surgical-technology", "veterinary-assistant", "web-design", "welding",
    ]);
  });

  it("leaves out fields on hold", () => {
    const { welding, cna } = readTrades();
    expect(openTrades({ welding, cna: { ...cna, onHold: true } })).toEqual({ welding });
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
    expect(staleReference({ electrical }, [], "2027-01-31")).toEqual([]);
    expect(staleReference({ electrical }, [], "2027-02-01")).toHaveLength(1);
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
    expect(staleReference({}, [old], "2027-01-31")).toEqual([]);
    expect(staleReference({}, [old], "2027-02-01")).toHaveLength(1);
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

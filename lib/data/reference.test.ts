import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REFERENCE_DIR, checkReference, readLicenses, readTrades, staleLicenses } from "./reference";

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
  it("is valid and covers the five trades in the plan", () => {
    expect(checkReference()).toEqual([]);
    expect(Object.keys(readTrades()).sort()).toEqual([
      "carpentry", "electrical", "hvac", "plumbing", "welding",
    ]);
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
    expect(staleLicenses({ electrical }, "2027-01-31")).toEqual([]);
    expect(staleLicenses({ electrical }, "2027-02-01")).toHaveLength(1);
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

import { describe, expect, it } from "vitest";
import { parseEducation } from "./bls-education";
import { parseFile, seriesId } from "./bls-oews";

const SOC = "47-2111";
const titles = new Map([[SOC, "Electricians"]]);

// Made-up figures in the shape BLS uses.
const VALUES = {
  employment: "1000",
  hourlyMedian: "30.50",
  annual10th: "40000",
  annualMedian: "63440",
  annual90th: "100000",
};
type Values = Partial<Record<keyof typeof VALUES, string>>;

const HEADER = "series_id                     \tyear\tperiod\t       value\tfootnote_codes";
const line = (id: string, value: string, year = "2025") =>
  `${id.padEnd(30)}\t${year}\tA01\t${value.padStart(12)}\t`;

function lines(changes: Values = {}) {
  return [
    HEADER,
    line("OEUN000000000000047211101", "999999"),
    ...Object.entries({ ...VALUES, ...changes }).map(([measure, value]) =>
      line(seriesId(SOC, measure as keyof typeof VALUES), value),
    ),
    line("OEUS340000000000051412101", "999999"),
  ];
}
const ROW = ["Electricians", SOC, "High school diploma or equivalent", "None", "Apprenticeship"];
const table = (row = ROW, year = "2025") =>
  ["Table 5.4 Education and training assignments by detailed occupation, " + year, ...row, "OOH Content"].join("\n");
const parse = (file: string[]) => parseFile(file, titles, parseEducation(table(), titles), "2026-12-26");

describe("BLS ingest", () => {
  it("builds 25-character series IDs", () => {
    expect(seriesId(SOC, "annualMedian")).toBe("OEUS340000000000047211113");
  });

  it("reads each figure and ignores other lines", async () => {
    const file = await parse(lines());
    expect(file).toMatchObject({ state: "NJ", year: 2025, retrievedAt: "2026-12-26" });
    expect(file.occupations).toHaveLength(1);
    expect(file.occupations[0]).toMatchObject({
      soc: SOC,
      title: "Electricians",
      employment: 1000,
      hourlyMedian: 30.5,
      annual10th: 40000,
      annualMedian: 63440,
      annual90th: 100000,
      entry: {
        education: "High school diploma or equivalent",
        experience: "None",
        training: "Apprenticeship",
      },
    });
    expect(file.educationYear).toBe(2025);
  });

  it("uses null when BLS doesn't publish a figure", async () => {
    const file = await parse(lines({ annual90th: "-" }));
    expect(file.occupations[0].annual90th).toBeNull();
  });

  it("uses the newest year", async () => {
    const old = lines({ employment: "1" }).slice(1).map((l) => l.replace("\t2025\t", "\t2024\t"));
    const file = await parse([...lines(), ...old]);
    expect(file.year).toBe(2025);
    expect(file.occupations[0].employment).toBe(1000);
  });

  it("stops when the education table isn't what we expect", () => {
    const read = (text: string) => () => parseEducation(text, titles);
    expect(read("Access Denied")).toThrow("title changed");
    expect(read(table(["Glaziers", "47-2121", ...ROW.slice(2)]))).toThrow("no row");
    expect(read(table(["Glaziers", ...ROW.slice(1)]))).toThrow('calls 47-2111 "Glaziers"');
    expect(read(table([...ROW.slice(0, 2), "A course", ...ROW.slice(3)]))).toThrow('has "A course"');
  });

  it("stops on missing data, mixed years, odd values or new columns", async () => {
    await expect(parse(lines().filter((l) => !l.includes("47211113")))).rejects.toThrow("no data");
    await expect(parse([])).rejects.toThrow("no data");
    await expect(
      parse(lines().map((l, i) => (i === 2 ? l.replace("2025", "2024") : l))),
    ).rejects.toThrow("mix of years");
    await expect(parse(lines({ annualMedian: "n/a" }))).rejects.toThrow("isn't a number");
    await expect(parse(lines({ annualMedian: "10" }))).rejects.toThrow("in order");
    await expect(parse(["<html>", ...lines()])).rejects.toThrow("columns changed");
  });
});

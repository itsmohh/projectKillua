import { describe, expect, it } from "vitest";
import { parseResponse, seriesFor, seriesId } from "./bls-oews";

const SOC = "47-2111";
const titles = new Map([[SOC, "Electricians"]]);

// Made-up figures in the shape BLS uses.
const VALUES = {
  employment: "1,000",
  hourlyMedian: "30.50",
  annual10th: "40000",
  annualMedian: "63440",
  annual90th: "100000",
};
type Values = Partial<Record<keyof typeof VALUES, string>>;

function response(changes: Values = {}, year = "2025") {
  const values = { ...VALUES, ...changes };
  return {
    status: "REQUEST_SUCCEEDED",
    message: [],
    Results: {
      series: Object.entries(values).map(([measure, value]) => ({
        seriesID: seriesId(SOC, measure as keyof typeof VALUES),
        data: [{ year, period: "A01", value, footnotes: [{}] }],
      })),
    },
  };
}
const parse = (json: unknown) => parseResponse(json, titles, "2026-12-26");

describe("BLS ingest", () => {
  it("builds 25-character series IDs", () => {
    expect(seriesId(SOC, "annualMedian")).toBe("OEUS340000000000047211113");
  });

  it("refuses to ask for more series than BLS allows", () => {
    expect(seriesFor(["1", "2", "3", "4", "5"])).toHaveLength(25);
    expect(() => seriesFor(["1", "2", "3", "4", "5", "6"])).toThrow("Split");
  });

  it("reads each figure", () => {
    const file = parse(response());
    expect(file).toMatchObject({ state: "NJ", year: 2025, retrievedAt: "2026-12-26" });
    expect(file.occupations[0]).toMatchObject({
      soc: SOC,
      title: "Electricians",
      employment: 1000,
      hourlyMedian: 30.5,
      annual10th: 40000,
      annualMedian: 63440,
      annual90th: 100000,
    });
  });

  it("uses null when BLS doesn't publish a figure", () => {
    expect(parse(response({ annual90th: "-" })).occupations[0].annual90th).toBeNull();
  });

  it("uses the newest year", () => {
    const json = response();
    for (const series of json.Results.series) {
      series.data.unshift({ ...series.data[0], year: "2024", value: "1" });
    }
    expect(parse(json).year).toBe(2025);
  });

  it("stops on a refusal, missing data, mixed years or odd values", () => {
    expect(() => parse({ status: "REQUEST_NOT_PROCESSED", message: ["Limit reached"] })).toThrow("Limit reached");

    const missing = response();
    missing.Results.series.pop();
    expect(() => parse(missing)).toThrow("no data");

    const mixed = response();
    mixed.Results.series[0].data[0].year = "2024";
    expect(() => parse(mixed)).toThrow("mix of years");

    expect(() => parse(response({ annualMedian: "n/a" }))).toThrow("isn't a number");
    expect(() => parse(response({ annualMedian: "10" }))).toThrow("in order");
  });

  it("passes on BLS's own message when it refuses", () => {
    const refusal = {
      status: "REQUEST_NOT_PROCESSED",
      message: ["The daily threshold has been reached."],
      Results: {},
    };
    expect(() => parseResponse(refusal, new Map(), "2026-12-26")).toThrow(
      "BLS refused: REQUEST_NOT_PROCESSED The daily threshold has been reached.",
    );
  });
});

import { z } from "zod";
import {
  occupationsSchema,
  type Occupation,
  type OccupationsFile,
} from "../data/reference";

/**
 * New Jersey wages from the BLS Occupational Employment and Wage Statistics
 * (OEWS), through the BLS public API. No key is needed.
 */
export const BLS_API = "https://api.bls.gov/publicAPI/v2/timeseries/data/";
const NJ_AREA = "3400000";
const ALL_INDUSTRIES = "000000";
/** The API's limit for one request without a key. */
const MAX_SERIES = 25;

const MEASURES = {
  employment: "01",
  hourlyMedian: "08",
  annual10th: "11",
  annualMedian: "13",
  annual90th: "15",
} as const;
type Measure = keyof typeof MEASURES;

/** "OE", not seasonally adjusted, state, area, industry, job, measure. */
export function seriesId(soc: string, measure: Measure) {
  return `OEUS${NJ_AREA}${ALL_INDUSTRIES}${soc.replace("-", "")}${MEASURES[measure]}`;
}

const measures = Object.keys(MEASURES) as Measure[];

export function seriesFor(socCodes: string[]) {
  const ids = socCodes.flatMap((soc) => measures.map((m) => seriesId(soc, m)));
  if (ids.length > MAX_SERIES) {
    throw new Error(
      `${ids.length} series needed, but BLS allows ${MAX_SERIES} per request. Split the request.`,
    );
  }
  return ids;
}

const responseSchema = z.object({
  status: z.string(),
  message: z.array(z.string()).default([]),
  Results: z
    .object({
      series: z.array(
        z.object({
          seriesID: z.string(),
          data: z.array(
            z.object({ year: z.string(), period: z.string(), value: z.string() }),
          ),
        }),
      )
      // BLS sends an empty "Results" when it refuses a request.
      .optional(),
    })
    .optional(),
});

/**
 * Turns a BLS response into the occupations file. Throws on anything
 * unexpected, so bad data is never saved.
 */
export function parseResponse(
  json: unknown,
  titles: Map<string, string>,
  retrievedAt: string,
): OccupationsFile {
  const response = responseSchema.parse(json);
  if (response.status !== "REQUEST_SUCCEEDED" || !response.Results?.series) {
    throw new Error(`BLS refused: ${response.status} ${response.message.join(" ")}`);
  }

  const latest = new Map(
    response.Results.series.map(({ seriesID, data }) => [
      seriesID,
      data.toSorted((a, b) => Number(b.year) - Number(a.year))[0],
    ]),
  );
  const years = new Set<string>();

  const occupations = [...titles].map(([soc, title]): Occupation => {
    const read = (measure: Measure) => {
      const id = seriesId(soc, measure);
      const entry = latest.get(id);
      if (!entry) throw new Error(`BLS sent no data for ${title} (${id})`);
      years.add(entry.year);
      return parseValue(entry.value, id);
    };
    return {
      soc,
      title,
      employment: read("employment"),
      hourlyMedian: read("hourlyMedian"),
      annual10th: read("annual10th"),
      annualMedian: read("annualMedian"),
      annual90th: read("annual90th"),
      seriesIds: measures.map((measure) => seriesId(soc, measure)),
    };
  });

  if (years.size !== 1) {
    throw new Error(`BLS sent a mix of years: ${[...years].sort().join(", ")}`);
  }

  return occupationsSchema.parse({
    state: "NJ",
    year: Number([...years][0]),
    sourceUrl: BLS_API,
    retrievedAt,
    occupations,
  });
}

/** BLS sends "-" or "*" when it doesn't publish a figure. */
function parseValue(value: string, id: string) {
  if (/^[-*#]*$/.test(value.trim())) return null;
  const number = Number(value.replaceAll(",", ""));
  if (!Number.isFinite(number)) {
    throw new Error(`BLS sent "${value}" for ${id}, which isn't a number`);
  }
  return number;
}

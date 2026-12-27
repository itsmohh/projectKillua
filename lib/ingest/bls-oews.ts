import {
  occupationsSchema,
  type Occupation,
  type OccupationsFile,
} from "../data/reference";
import { BLS_EDUCATION_PAGE, parseEducation } from "./bls-education";

/**
 * New Jersey wages from the BLS Occupational Employment and Wage Statistics
 * (OEWS). This is BLS's bulk file of the latest estimates for every area, one
 * figure per line. Unlike the BLS API, it has no daily limit and needs no key.
 * The format is described in oe.txt, in the same folder.
 */
export const BLS_FILE =
  "https://download.bls.gov/pub/time.series/oe/oe.data.0.Current";
const NJ_AREA = "3400000";
const ALL_INDUSTRIES = "000000";
const COLUMNS = ["series_id", "year", "period", "value", "footnote_codes"];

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

/**
 * Reads the bulk file's lines into the occupations file. Throws on anything
 * unexpected, so bad data is never saved.
 */
export async function parseFile(
  lines: AsyncIterable<string> | Iterable<string>,
  titles: Map<string, string>,
  education: ReturnType<typeof parseEducation>,
  retrievedAt: string,
): Promise<OccupationsFile> {
  const wanted = new Set(
    [...titles.keys()].flatMap((soc) => measures.map((m) => seriesId(soc, m))),
  );
  const latest = new Map<string, { year: string; value: string }>();
  let checkedColumns = false;

  for await (const line of lines) {
    if (!checkedColumns) {
      const columns = line.split("\t").map((name) => name.trim());
      if (columns.join() !== COLUMNS.join()) {
        throw new Error(`The BLS file's columns changed: ${columns.join(", ")}`);
      }
      checkedColumns = true;
      continue;
    }
    // The file has millions of lines, so skip the others before splitting.
    const id = line.slice(0, line.indexOf("\t")).trimEnd();
    if (!wanted.has(id)) continue;
    const [, year, , value] = line.split("\t").map((cell) => cell.trim());
    const known = latest.get(id);
    if (!known || Number(year) > Number(known.year)) latest.set(id, { year, value });
  }

  const years = new Set<string>();

  const occupations = [...titles].map(([soc, title]): Occupation => {
    const read = (measure: Measure) => {
      const id = seriesId(soc, measure);
      const entry = latest.get(id);
      if (!entry) throw new Error(`The BLS file has no data for ${title} (${id})`);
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
      entry: education.needs.get(soc)!,
      seriesIds: measures.map((measure) => seriesId(soc, measure)),
    };
  });

  if (years.size !== 1) {
    throw new Error(`The BLS file has a mix of years: ${[...years].sort().join(", ")}`);
  }

  return occupationsSchema.parse({
    state: "NJ",
    year: Number([...years][0]),
    sourceUrl: BLS_FILE,
    educationSourceUrl: BLS_EDUCATION_PAGE,
    educationYear: education.year,
    retrievedAt,
    occupations,
  });
}

/** BLS uses "-" or "*" when it doesn't publish a figure. */
function parseValue(value: string, id: string) {
  if (/^[-*#]*$/.test(value.trim())) return null;
  const number = Number(value.replaceAll(",", ""));
  if (!Number.isFinite(number)) {
    throw new Error(`The BLS file has "${value}" for ${id}, which isn't a number`);
  }
  return number;
}

import { unzipSync } from "fflate";
import { z } from "zod";
import { NJ_COUNTIES, type County, type Institution } from "../data/universe";
import { parseCsv } from "./csv";
import { slugify } from "./names";
import { SCORECARD_API } from "./scorecard";

/** Every school district in the country, from the US Department of Education. */
export const DISTRICTS_URL = "https://nces.ed.gov/ccd/Data/zip/ccd_lea_029_2425_w_1a_073025.zip";
/** Every apprenticeship sponsor in the country. The button for it is on apprenticeship.gov/partner-finder. */
export const SPONSORS_URL =
  "https://www.apprenticeship.gov/sites/default/files/wps/oa_partner_sponsors.csv";

function readCounty(value: string): County | null {
  const name = value.replace(/ County$/i, "").trim();
  return NJ_COUNTIES.find((county) => county.toLowerCase() === name.toLowerCase()) ?? null;
}

function parseWebsite(value: string | null | undefined) {
  const address = value?.trim();
  if (!address) return null;
  const url = /^https?:\/\//i.test(address) ? address : `https://${address}`;
  return URL.canParse(url) ? new URL(url).href : null;
}

/** Where every public school is. We use it to see which counties a ZIP code is in. */
export const SCHOOL_PLACES_URL =
  "https://nces.ed.gov/programs/edge/data/EDGE_GEOCODE_PUBLICSCH_2425.zip";

export function readZipCounties(file: Uint8Array) {
  const counties = new Map<string, Set<County>>();
  const [text] = Object.values(unzipSync(file, { filter: (entry) => /\.txt$/i.test(entry.name) }));
  if (!text) throw new Error("The school places download has no text file");
  for (const line of new TextDecoder("latin1").decode(text).split("\n")) {
    const fields = line.split("|");
    const county = fields[6] === "NJ" ? readCounty(fields[10]) : null;
    if (!county) continue;
    const zip = fields[7].slice(0, 5);
    counties.set(zip, (counties.get(zip) ?? new Set()).add(county));
  }
  if (counties.size === 0) throw new Error("The school places file has no New Jersey counties");
  return counties;
}

const properCity = (city: string) =>
  city
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[A-Z]{3,}/g, (word) => word[0] + word.slice(1).toLowerCase()) || null;

function unzipCsv(file: Uint8Array, name: RegExp) {
  const [csv] = Object.values(unzipSync(file, { filter: (entry) => name.test(entry.name) }));
  if (!csv) throw new Error(`The download has no file like ${name}`);
  return parseCsv(new TextDecoder().decode(csv));
}

/**
 * The county vocational districts. In New Jersey, they're the only districts
 * the federal list calls specialized.
 */
export function readVocationalDistricts(file: Uint8Array): Institution[] {
  return unzipCsv(file, /^ccd_lea.*\.csv$/i)
    .filter((row) => row.ST === "NJ" && row.LEA_TYPE_TEXT === "Specialized public school district")
    .map((row) => {
      const county = NJ_COUNTIES.find((name) => row.LEA_NAME.includes(name));
      if (!county) throw new Error(`Which county is ${row.LEA_NAME} in?`);
      return {
        id: `nces-${row.LEAID}`,
        name: row.LEA_NAME,
        city: properCity(row.LCITY),
        counties: [county],
        website: parseWebsite(row.WEBSITE),
      };
    });
}

/** Each school's county, by federal school ID. College Scorecard doesn't give it. */
export function readSchoolCounties(directory: Uint8Array) {
  return new Map(
    unzipCsv(directory, /^hd\d{4}\.csv$/i).flatMap((row) => {
      const county = row.STABBR === "NJ" ? readCounty(row.COUNTYNM) : null;
      return county ? [[row.UNITID, county] as const] : [];
    }),
  );
}

export function collegesUrl(page: number) {
  const params = new URLSearchParams({
    "school.state": "NJ",
    "school.operating": "1",
    fields: [
      "id",
      "school.name",
      "school.city",
      "school.school_url",
      "school.ownership",
      "school.degrees_awarded.predominant",
      "school.degrees_awarded.highest",
      "school.carnegie_basic",
    ].join(","),
    per_page: "100",
    page: String(page),
  });
  return `${SCORECARD_API}?${params}`;
}

const collegesSchema = z.object({
  metadata: z.object({ total: z.int() }),
  results: z.array(
    z.object({
      id: z.int(),
      "school.name": z.string(),
      "school.city": z.string().nullish(),
      "school.school_url": z.string().nullish(),
      "school.ownership": z.int().nullish(),
      "school.degrees_awarded.predominant": z.int().nullish(),
      "school.degrees_awarded.highest": z.int().nullish(),
      "school.carnegie_basic": z.int().nullish(),
    }),
  ),
});
export type College = z.infer<typeof collegesSchema>["results"][number];

/** `getPage` returns the API's JSON for a page number, starting at 0. */
export async function fetchColleges(getPage: (page: number) => Promise<unknown>): Promise<College[]> {
  const colleges: College[] = [];
  for (let page = 0; ; page++) {
    const { metadata, results } = collegesSchema.parse(await getPage(page));
    colleges.push(...results);
    if (colleges.length >= metadata.total) return colleges;
    if (results.length === 0) throw new Error(`Got ${colleges.length} of ${metadata.total} colleges`);
  }
}

const ASSOCIATE = 2;
const PUBLIC = 1;
const FAITH_RELATED = 24;
/** Newer ones aren't in the Carnegie groups yet. */
const RABBINICAL = /\b(yeshivas?|rabbinical|rabbi|talmudical|beth medrash|bais medrash|bet midrash|mosdos|keser torah|seminary)\b/i;

/** Schools that give degrees. County colleges have their own list, and trade schools give only certificates. */
export function findColleges(colleges: College[], counties: Map<string, County>): Institution[] {
  return colleges
    .filter((college) => {
      const degree = Math.max(
        college["school.degrees_awarded.highest"] ?? 0,
        college["school.degrees_awarded.predominant"] ?? 0,
      );
      const isCountyCollege = college["school.ownership"] === PUBLIC && degree === ASSOCIATE;
      return degree >= ASSOCIATE && !isCountyCollege;
    })
    .map((college) => {
      const county = counties.get(String(college.id));
      const isSeminary =
        college["school.carnegie_basic"] === FAITH_RELATED || RABBINICAL.test(college["school.name"]);
      return {
        id: `ipeds-${college.id}`,
        name: college["school.name"],
        ...(isSeminary && { kind: "seminary" as const }),
        city: properCity(college["school.city"] ?? ""),
        counties: county ? [county] : [],
        website: parseWebsite(college["school.school_url"]),
      };
    });
}

/** Unions, by how the federal list names them: "UA, Plumbers, Local 24 JATC". */
const UNION =
  /\b(J\.?A\.?T?\.?C|Local (Union |No\. ?|# ?)?#?\d+|I\.A\.T\.S\.E|IUPAT|United Association|Association of Machinists|Laborers Apprenticeship|Carpenters Technical)\b/i;

/**
 * New Jersey's sponsors. The file also has contact people, emails, phone numbers
 * and street addresses. This repo is public, so we leave all of those out.
 */
export function readSponsors(csv: string, zipCounties: Map<string, Set<County>>): Institution[] {
  const sponsors = new Map<string, Institution>();
  for (const row of parseCsv(csv)) {
    if (row.STATE !== "NJ" || row["ORGANIZATION TYPE"] !== "Sponsor") continue;
    const name = row["ORGANIZATION NAME"].replace(/\s+/g, " ").trim();
    const zip = row.ZIP.trim().slice(0, 5).padStart(5, "0");
    const id = slugify(`sponsor ${name} ${zip}`);
    // Some counties in the file are wrong. If the ZIP code is only in another one, use that.
    const listed = readCounty(row.COUNTY);
    const possible = [...(zipCounties.get(zip) ?? [])];
    const county = possible.length === 1 ? possible[0] : listed;
    sponsors.set(id, {
      id,
      name,
      ...(UNION.test(name) && { kind: "union" as const }),
      city: properCity(row.CITY),
      counties: county ? [county] : [],
      website: parseWebsite(row["ORGANIZATION URL"]),
    });
  }
  return [...sponsors.values()];
}

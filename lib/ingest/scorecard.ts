import { z } from "zod";
import type { Candidate } from "../data/candidates";
import type { Trades } from "../data/reference";
import { awardsKey, type Awards } from "./ipeds";

/** Schools and their programs, from the US Department of Education. */
export const SCORECARD_API =
  "https://api.data.gov/ed/collegescorecard/v1/schools";
const PER_PAGE = 100;

/**
 * Scorecard reports only the first four digits of a program code. 15.06 covers
 * industrial technology in general, so it would mostly find unrelated programs.
 */
const TOO_BROAD = ["15.06"];

/**
 * These four digits mix our programs with very different ones: nursing
 * assistants with practical nurses, EMTs with radiology, cars with aircraft,
 * excavators with trucks. So the school also has to report an award in one of
 * our exact codes.
 */
const MIXED = [
  "10.02", "10.03", "11.01", "11.08", "11.10", "12.05", "30.70", "30.71", "46.04", "47.01", "47.06",
  "49.02", "50.04", "50.06", "51.06", "51.07", "51.08", "51.09", "51.10", "51.26", "51.39",
];
/** Fields that need an exact code too. Sheet metal shares its four digits with welding. */
const EXACT_ONLY = ["sheet-metal"];

/** Fields where a degree is a different path: paramedic or computer science. */
const CERTIFICATES_ONLY = ["emt", "it", "software", "web-design", "data-analytics"];
const CERTIFICATE = 1;

export function schoolsUrl(page: number) {
  const params = new URLSearchParams({
    "school.state": "NJ",
    "school.operating": "1",
    fields: [
      "id",
      "school.name",
      "school.city",
      "school.zip",
      "school.school_url",
      "latest.programs.cip_4_digit",
    ].join(","),
    per_page: String(PER_PAGE),
    page: String(page),
  });
  return `${SCORECARD_API}?${params}`;
}

const pageSchema = z.object({
  metadata: z.object({ total: z.int(), page: z.int(), per_page: z.int() }),
  results: z.array(
    z.object({
      id: z.int(),
      "school.name": z.string(),
      "school.city": z.string().nullish(),
      "school.zip": z.string().nullish(),
      "school.school_url": z.string().nullish(),
      "latest.programs.cip_4_digit": z
        .array(
          z.object({
            code: z.string().regex(/^\d{4}$/),
            title: z.string(),
            credential: z.object({ level: z.int(), title: z.string() }),
            counts: z.object({ ipeds_awards2: z.int().nullish() }).nullish(),
          }),
        )
        .nullish(),
    }),
  ),
});
type School = z.infer<typeof pageSchema>["results"][number];

/** `getPage` returns the API's JSON for a page number, starting at 0. */
export async function fetchSchools(
  getPage: (page: number) => Promise<unknown>,
): Promise<School[]> {
  const schools: School[] = [];
  for (let page = 0; ; page++) {
    const { metadata, results } = pageSchema.parse(await getPage(page));
    schools.push(...results);
    if (schools.length >= metadata.total) return schools;
    if (results.length === 0) {
      throw new Error(`Got ${schools.length} of ${metadata.total} schools`);
    }
  }
}

export function findTradePrograms(
  schools: School[],
  trades: Trades,
  awards: Awards,
  retrievedAt: string,
): Candidate[] {
  return schools.flatMap((school) =>
    (school["latest.programs.cip_4_digit"] ?? []).flatMap((program) => {
      const family = `${program.code.slice(0, 2)}.${program.code.slice(2)}`;
      if (TOO_BROAD.includes(family)) return [];
      const { level } = program.credential;
      const awarded = awards.get(awardsKey(String(school.id), level)) ?? [];
      const matching = Object.keys(trades).filter(
        (key) =>
          (level === CERTIFICATE || !CERTIFICATES_ONLY.includes(key)) &&
          Object.keys(trades[key].cip).some(
            (cip) =>
              cip.startsWith(family) &&
              (awarded.includes(cip) || !(MIXED.includes(family) || EXACT_ONLY.includes(key))),
          ),
      );
      if (matching.length === 0) return [];

      const recordId = `${school.id}-${program.code}-${level}`;
      return {
        id: recordId,
        source: "scorecard" as const,
        discoveryOnly: false,
        title: program.title.replace(/\.$/, ""),
        trades: Object.fromEntries(matching.map((key) => [key, ["cip" as const]])),
        codes: { cip: [], cipFamily: [family], soc: [] },
        credential: program.credential.title,
        recentAwards: program.counts?.ipeds_awards2 ?? null,
        provider: {
          name: school["school.name"],
          city: school["school.city"] || null,
          state: "NJ",
          zip: school["school.zip"] || null,
          website: parseWebsite(school["school.school_url"]),
          ipedsUnitId: String(school.id),
        },
        record: {
          url: SCORECARD_API,
          sourceType: "api" as const,
          recordId,
          retrievedAt,
        },
      };
    }),
  );
}

/** Many are listed without "https://". */
function parseWebsite(value: string | null | undefined) {
  if (!value) return null;
  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return URL.canParse(url) ? url : null;
}

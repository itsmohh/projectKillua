import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { Program, Provider } from "./schema";

/**
 * The coverage map: every place in New Jersey that could run a program for us,
 * from official lists, and what we know about each. Never shown on the site.
 */
export const UNIVERSE_DIR = path.join(process.cwd(), "data", "universe");

export const NJ_COUNTIES = [
  "Atlantic", "Bergen", "Burlington", "Camden", "Cape May", "Cumberland", "Essex", "Gloucester",
  "Hudson", "Hunterdon", "Mercer", "Middlesex", "Monmouth", "Morris", "Ocean", "Passaic", "Salem",
  "Somerset", "Sussex", "Union", "Warren",
] as const;
export type County = (typeof NJ_COUNTIES)[number];

type Category = {
  name: string;
  /** For the narrow county table. */
  short: string;
  /** Which of a provider's programs count here. */
  counts: (program: Program) => boolean;
};

/** One file each in data/universe, in the order the report shows them. */
export const CATEGORIES = {
  "county-vocational": {
    name: "County vocational-technical districts",
    short: "Vo-tech",
    counts: () => true,
  },
  "county-colleges": { name: "County colleges", short: "County college", counts: () => true },
  "workforce-boards": {
    name: "Workforce boards (youth programs)",
    short: "Workforce board",
    counts: ({ category }) => category === "youth_program" || category === "summer_job",
  },
  "summer-jobs": {
    name: "City and state summer youth jobs",
    short: "Summer jobs",
    counts: ({ category }) => category === "summer_job",
  },
  "youth-employers": {
    name: "Employers that may take teens",
    short: "Employers",
    counts: ({ category }) => category === "summer_job" || category === "youth_program",
  },
  colleges: {
    name: "Colleges and universities (pre-college)",
    short: "Colleges",
    counts: ({ category }) => category === "pre_college",
  },
  "apprenticeship-sponsors": {
    name: "Registered apprenticeship sponsors",
    short: "Sponsors",
    counts: ({ category }) => category === "apprenticeship",
  },
} satisfies Record<string, Category>;
export type CategoryKey = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

/** The kinds of employer in youth-employers.json. The county and city lists are elsewhere. */
export const EMPLOYERS = {
  hospital: "Hospitals",
  utility: "Utilities",
  museum: "Museums",
  county_park: "County parks",
  ymca: "YMCAs",
} as const;
export type EmployerKind = keyof typeof EMPLOYERS;
const EMPLOYER_KINDS = Object.keys(EMPLOYERS) as [EmployerKind, ...EmployerKind[]];

/**
 * The owner looks at a private employer's first listing, so being on our list
 * isn't enough to publish by itself. County parks are government.
 */
export const isPrivateEmployer = ({ kind }: Pick<Institution, "kind">) =>
  kind !== "county_park" && EMPLOYER_KINDS.some((employer) => employer === kind);

const text = z.string().trim().min(1);
// The federal files have people's names, emails and phone numbers. None belong here.
const withoutEmail = text.refine((value) => !/\S@\S/.test(value), { message: "Leave out email addresses" });
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const url = z.url({ protocol: /^https?$/ });

const institutionSchema = z.strictObject({
  /** "ipeds-" plus the federal school ID matches our provider with that ID. */
  id,
  name: withoutEmail,
  /**
   * Counted apart from the rest. "union" is a union's apprenticeship program.
   * "seminary" is a seminary or rabbinical college. Every employer has a kind.
   */
  kind: z.enum(["union", "seminary", ...EMPLOYER_KINDS]).optional(),
  city: text.nullable(),
  /** More than one if it serves more than one. Empty if the list doesn't say. */
  counties: z.array(z.enum(NJ_COUNTIES)),
  website: url.nullable(),
});
export type Institution = z.infer<typeof institutionSchema>;

const listSchema = z.strictObject({
  sources: z.array(z.strictObject({ name: text, url, retrievedAt: z.iso.date() })).min(1),
  /** What the list leaves out or gets wrong. */
  notes: z.array(text),
  institutions: z.array(institutionSchema),
});
export type UniverseList = z.infer<typeof listSchema>;

const checksSchema = z.strictObject({
  /** Our provider or program files for each institution, when the school ID can't tell. */
  links: z.record(id, z.strictObject({ providers: z.array(id).optional(), programs: z.array(id).optional() })),
  /** What we found. Anything not here is "not checked yet". "Listed" and "draft" come from our files. */
  checks: z.record(
    id,
    z.strictObject({
      status: z.enum(["blocked", "no_program", "not_checked"]),
      note: withoutEmail,
      checkedOn: z.iso.date(),
    }),
  ),
});
export type Checks = z.infer<typeof checksSchema>;

export type Universe = { lists: Record<CategoryKey, UniverseList>; checks: Checks };

const readJson = (dir: string, name: string) =>
  JSON.parse(readFileSync(path.join(dir, `${name}.json`), "utf8"));

export function readList(key: CategoryKey, dir = UNIVERSE_DIR): UniverseList | null {
  return existsSync(path.join(dir, `${key}.json`)) ? listSchema.parse(readJson(dir, key)) : null;
}

export function readUniverse(dir = UNIVERSE_DIR): Universe {
  return {
    lists: Object.fromEntries(
      CATEGORY_KEYS.map((key) => [key, listSchema.parse(readJson(dir, key))]),
    ) as Universe["lists"],
    checks: checksSchema.parse(readJson(dir, "checks")),
  };
}

/** Problems with the coverage map, as messages. */
export function checkUniverse(
  { lists, checks }: Universe,
  providers: Pick<Provider, "slug">[],
  programs: Pick<Program, "slug">[],
): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const key of CATEGORY_KEYS) {
    for (const { id } of lists[key].institutions) {
      if (ids.has(id)) errors.push(`universe/${key}.json: ${id} is there twice`);
      ids.add(id);
    }
  }
  for (const { id, kind } of lists["youth-employers"].institutions) {
    if (!kind || !(kind in EMPLOYERS)) errors.push(`universe/youth-employers.json: ${id} needs a kind of employer`);
  }
  const known = {
    providers: new Set(providers.map(({ slug }) => slug)),
    programs: new Set(programs.map(({ slug }) => slug)),
  };
  for (const id of [...Object.keys(checks.links), ...Object.keys(checks.checks)]) {
    if (!ids.has(id)) errors.push(`universe/checks.json: ${id} isn't on any list`);
  }
  for (const [id, link] of Object.entries(checks.links)) {
    for (const kind of ["providers", "programs"] as const) {
      for (const slug of link[kind] ?? []) {
        if (!known[kind].has(slug)) errors.push(`universe/checks.json: ${id}: no file for ${slug}`);
      }
    }
  }
  return errors;
}

/** The list as a file, one institution to a line so changes are easy to read. */
export function formatList({ institutions, ...about }: UniverseList) {
  const head = JSON.stringify(about, null, 2).slice(0, -2);
  const rows = institutions.map((row) => `    ${JSON.stringify(row)}`).join(",\n");
  return `${head},\n  "institutions": [\n${rows}\n  ]\n}\n`;
}

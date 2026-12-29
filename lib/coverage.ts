import {
  CATEGORIES,
  CATEGORY_KEYS,
  EMPLOYERS,
  NJ_COUNTIES,
  type CategoryKey,
  type County,
  type Institution,
  type Universe,
} from "./data/universe";
import type { Program, Provider } from "./data/schema";

export const STATUSES = {
  listed: "Listed",
  draft: "Draft",
  blocked: "Blocked or unreadable",
  no_program: "No relevant program",
  not_checked: "Not checked yet",
} as const;
export type CoverageStatus = keyof typeof STATUSES;

export type Covered = Institution & {
  category: CategoryKey;
  status: CoverageStatus;
  /** Slugs of programs of this kind the public can see, including ones closed until next year. */
  listed: string[];
  drafts: number;
  note: string | null;
};

/** Every institution, with its status worked out from our listings and checks. */
export function findCoverage(
  { lists, checks }: Universe,
  providers: Provider[],
  programs: Program[],
): Covered[] {
  const bySchoolId = new Map<string, string>(
    providers.flatMap(({ slug, externalIds }) =>
      externalIds.ipedsUnitId ? [[`ipeds-${externalIds.ipedsUnitId}`, slug] as const] : [],
    ),
  );
  return CATEGORY_KEYS.flatMap((category) =>
    lists[category].institutions.map((institution) => {
      const link = checks.links[institution.id];
      const slugs = [...(link?.providers ?? []), bySchoolId.get(institution.id)];
      const ours = programs.filter(
        (program) =>
          link?.programs?.includes(program.slug) ||
          (slugs.includes(program.providerSlug) && CATEGORIES[category].counts(program)),
      );
      const listed = ours
        .filter(({ status }) => status === "published" || status === "closed")
        .map(({ slug }) => slug);
      const drafts = ours.filter(({ status }) => status === "draft").length;
      const check = checks.checks[institution.id];
      return {
        ...institution,
        category,
        status: listed.length > 0 ? "listed" : drafts > 0 ? "draft" : (check?.status ?? "not_checked"),
        listed,
        drafts,
        note: check?.note ?? null,
      };
    }),
  );
}

/**
 * Listed, out of everyone who may have a program for us. Places we've confirmed
 * have none don't count against us.
 */
function share(rows: Covered[]) {
  const listed = rows.filter(({ status }) => status === "listed").length;
  const total = rows.filter(({ status }) => status !== "no_program").length;
  return { listed, total, percent: total === 0 ? null : percent(listed, total) };
}

function percent(part: number, whole: number) {
  const value = (100 * part) / whole;
  // "0%" would hide the few we have among 1,800 sponsors.
  return value > 0 && value < 1 ? "<1%" : `${Math.round(value)}%`;
}

const isSeminary = ({ kind }: Covered) => kind === "seminary";
const isSponsor = ({ category }: Covered) => category === "apprenticeship-sponsors";

/** The rows of the category table: some categories are split, so one part doesn't hide the other. */
function groups(rows: Covered[]): [name: string, rows: Covered[]][] {
  return CATEGORY_KEYS.flatMap((key): [string, Covered[]][] => {
    const { name } = CATEGORIES[key];
    const all = rows.filter(({ category }) => category === key);
    if (key === "colleges") {
      return [
        [name, all.filter((row) => !isSeminary(row))],
        ["Seminaries and rabbinical colleges", all.filter(isSeminary)],
      ];
    }
    if (key === "apprenticeship-sponsors") {
      return [
        ["Apprenticeship sponsors: unions", all.filter(({ kind }) => kind === "union")],
        ["Apprenticeship sponsors: everyone else", all.filter(({ kind }) => kind !== "union")],
      ];
    }
    if (key === "youth-employers") {
      return Object.entries(EMPLOYERS).map(([employer, plural]) => [
        `Employers: ${plural}`,
        all.filter(({ kind }) => kind === employer),
      ]);
    }
    return [[name, all]];
  });
}

/** What the county figures count: everything but seminaries and non-union sponsors. */
const inCounty = (rows: Covered[], county: County) =>
  rows.filter(
    (row) =>
      row.counties.includes(county) && !isSeminary(row) && (!isSponsor(row) || row.kind === "union"),
  );

/** How much of New Jersey we cover, by category and by county, in Markdown. */
export function coverageReport(universe: Universe, providers: Provider[], programs: Program[]): string[] {
  const rows = findCoverage(universe, providers, programs);
  const cell = (part: Covered[]) => {
    const { listed, total } = share(part);
    return part.length === 0 ? "–" : `${listed}/${total}`;
  };
  const count = (part: Covered[], status: CoverageStatus) =>
    part.filter((row) => row.status === status).length;
  const unplaced = rows.filter(({ counties }) => counties.length === 0).length;

  return [
    "## Coverage of New Jersey",
    "",
    "Places on official lists that could have a program for us, and how many have one on the site.",
    "",
    "| Category | On the list | Covered | Listed | Programs | Draft | Blocked | No program | Not checked |",
    "|---|---|---|---|---|---|---|---|---|",
    ...groups(rows).map(([name, part]) =>
      [
        "",
        name,
        part.length,
        share(part).percent ?? "–",
        count(part, "listed"),
        new Set(part.flatMap(({ listed }) => listed)).size,
        count(part, "draft"),
        count(part, "blocked"),
        count(part, "no_program"),
        count(part, "not_checked"),
        "",
      ]
        .join(" | ")
        .trim(),
    ),
    "",
    `| County | Covered | ${CATEGORY_KEYS.map((key) => (key === "apprenticeship-sponsors" ? "Unions" : CATEGORIES[key].short)).join(" | ")} | Other sponsors |`,
    `|---|---|${CATEGORY_KEYS.map(() => "---|").join("")}---|`,
    ...NJ_COUNTIES.map((county) => {
      const here = inCounty(rows, county);
      const others = rows.filter(
        (row) => isSponsor(row) && row.kind !== "union" && row.counties.includes(county),
      );
      const cells = CATEGORY_KEYS.map((key) => cell(here.filter(({ category }) => category === key)));
      return `| ${county} | ${share(here).percent ?? "–"} | ${cells.join(" | ")} | ${cell(others)} |`;
    }),
    "",
    "- Covered means at least one program of that kind is on the site, including ones closed until next year. It doesn't mean we have all of them. Places we've confirmed have no program are left out.",
    "- The county figure leaves out seminaries and non-union sponsors, which are mostly single companies.",
    "- Unions count in the county of their office, but many take people from several counties.",
    "- A place that serves several counties counts in each one. A place can be in more than one category.",
    ...(unplaced > 0 ? [`- ${unplaced} places have no New Jersey county on the official list, so they aren't in the county table.`] : []),
    "- `npm run coverage` prints every place with its status.",
  ];
}

import type { Trades } from "./data/reference";
import type { Program, Provider } from "./data/schema";
import {
  CATEGORIES,
  CLOSED_NOW,
  COST_LABELS,
  DUAL_ENROLLMENT,
  FORMAT_LABELS,
  comparablePrice,
  formatKeyFact,
  formatLocation,
  formatPrice,
  formatPriceNote,
} from "./format";
import { describeVerified, type Verified } from "./verified";

// This runs in the browser, so it must not import the schemas or repository
// (types are fine).

export const PAGE_SIZE = 18;
export const AGES = [14, 15, 16, 17, 18, 19, 20, 21];
const DEADLINE_DAYS = 30;

/** One entry in /search-index.json: only what the cards and filters need. */
export type ProgramSummary = Pick<
  Program,
  "slug" | "title" | "summary" | "category" | "dualEnrollment"
> & {
  trades: { key: string; name: string }[];
  provider: string | null;
  cost: Program["cost"]["type"];
  format: Program["location"]["format"];
  county: string | null;
  minAge: number | null;
  maxAge: number | null;
  /** For sorting. See comparablePrice. */
  priceUsd: number | null;
  /** Taking applications now, or all year. */
  isOpen: boolean;
  /** Deadlines of offerings that aren't closed, as YYYY-MM-DD. */
  deadlines: string[];
  // Ready-to-show text for the card.
  /** The actual price if we know it, like "$60/credit". */
  price: string | null;
  /** What to add when the price is missing. */
  priceNote: string | null;
  /** The next deadline, or "Open now". */
  keyFact: string | null;
  location: string;
  verified: Verified | null;
};

export function summarize(
  program: Program,
  provider: Provider | null,
  trades: Trades,
  today: string,
): ProgramSummary {
  const { slug, title, summary, category, dualEnrollment, eligibility } = program;
  const deadlines = program.offerings.flatMap((offering) =>
    offering.status !== "closed" && offering.applicationDeadline !== null
      ? [offering.applicationDeadline]
      : [],
  );
  return {
    slug,
    title,
    summary,
    category,
    dualEnrollment,
    trades: program.trades.map((key) => ({ key, name: trades[key].name })),
    provider: provider?.name ?? null,
    cost: program.cost.type,
    format: program.location.format,
    county: program.location.county,
    minAge: eligibility.minAge,
    maxAge: eligibility.maxAge,
    priceUsd: comparablePrice(program.cost),
    isOpen: program.offerings.some(
      ({ status, rollingAdmission }) =>
        status === "open" || (rollingAdmission === true && status !== "closed"),
    ),
    deadlines,
    price: formatPrice(program.cost),
    priceNote: formatPriceNote(program.cost),
    keyFact: formatKeyFact(program, nextDeadline(deadlines, today)),
    location: formatLocation(program.location),
    verified:
      program.lastVerified === null
        ? null
        : describeVerified(program.lastVerified, today),
  };
}

/** The soonest deadline that hasn't passed. */
export function nextDeadline(deadlines: string[], today: string): string | null {
  return deadlines.filter((date) => date >= today).toSorted()[0] ?? null;
}

export type Option = { value: string; label: string };

/** The value of the "path" filter that means career training and apprenticeships. */
export const ALL_TRADES = "trades";
/** The value of the "path" filter that means college classes during high school. */
export const DUAL_ENROLLMENT_PATH = "dual_enrollment";
const TRADE_CATEGORIES: ProgramSummary["category"][] = [
  "trade_school",
  "pre_apprenticeship",
  "apprenticeship",
  "summer_trade_camp",
];

/** The choices for each filter, limited to ones that match some program. */
export type FilterOptions = Record<
  "path" | "trade" | "cost" | "county" | "format",
  Option[]
>;

export function filterOptions(programs: ProgramSummary[]): FilterOptions {
  const labeled = <K extends string>(
    labels: Record<K, string>,
    used: (K | null)[],
  ) =>
    (Object.keys(labels) as K[])
      .filter((value) => used.includes(value))
      .map((value) => ({ value, label: labels[value] }));
  const counties = new Set(
    programs.map((p) => p.county).filter((county) => county !== null),
  );
  const trades = new Map(
    programs.flatMap((p) => p.trades).map(({ key, name }) => [key, name]),
  );

  return {
    path: [
      ...(programs.some((p) => TRADE_CATEGORIES.includes(p.category))
        ? [{ value: ALL_TRADES, label: "Career training and apprenticeships" }]
        : []),
      ...labeled(
        mapValues(CATEGORIES, ({ label }) => label),
        programs.map((p) => p.category),
      ).flatMap((option) =>
        // It's one kind of pre-college program, so it goes right below that.
        option.value === "pre_college" && programs.some((p) => p.dualEnrollment)
          ? [
              option,
              {
                value: DUAL_ENROLLMENT_PATH,
                label: `${DUAL_ENROLLMENT} (college classes in high school)`,
              },
            ]
          : [option],
      ),
    ],
    trade: [...trades]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    cost: labeled(
      COST_LABELS,
      programs.map((p) => p.cost),
    ),
    county: [...counties].sort().map((county) => ({ value: county, label: county })),
    format: labeled(
      FORMAT_LABELS,
      programs.map((p) => p.format),
    ),
  };
}

function mapValues<K extends string, A, B>(
  record: Record<K, A>,
  change: (value: A) => B,
) {
  return Object.fromEntries(
    Object.entries<A>(record).map(([key, value]) => [key, change(value)]),
  ) as Record<K, B>;
}

/** Filter values as they appear in the URL. An empty string means "any". */
export type Filters = Record<
  "q" | "path" | "trade" | "cost" | "age" | "county" | "format" | "deadline",
  string
>;

export const NO_FILTERS: Filters = {
  q: "",
  path: "",
  trade: "",
  cost: "",
  age: "",
  county: "",
  format: "",
  deadline: "",
};

/** Reads filters from a URL or form. Values we don't offer are ignored. */
export function readFilters(
  params: { get(name: string): unknown },
  options: FilterOptions,
): Filters {
  const read = (name: keyof Filters) => {
    const value = params.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const pick = (name: keyof FilterOptions) =>
    options[name].some((option) => option.value === read(name))
      ? read(name)
      : "";

  return {
    q: read("q"),
    path: pick("path"),
    trade: pick("trade"),
    cost: pick("cost"),
    age: AGES.some((age) => String(age) === read("age")) ? read("age") : "",
    county: pick("county"),
    format: pick("format"),
    deadline: read("deadline") === "soon" ? "soon" : "",
  };
}

const SHOWN_SIMILAR = 3;

/**
 * Others with a shared trade, or of the same type if the program has no trade.
 * The same type and then the same county come first.
 */
export function similarPrograms(programs: ProgramSummary[], slug: string) {
  const program = programs.find((p) => p.slug === slug);
  if (!program) return [];
  const trades = program.trades.map(({ key }) => key);
  const isSameType = (p: ProgramSummary) => p.category === program.category;
  const closeness = (p: ProgramSummary) =>
    (isSameType(p) ? 2 : 0) + (p.county !== null && p.county === program.county ? 1 : 0);
  return programs
    .filter(
      (p) =>
        p.slug !== slug &&
        p.keyFact !== CLOSED_NOW &&
        (trades.length > 0 ? p.trades.some(({ key }) => trades.includes(key)) : isSameType(p)),
    )
    .toSorted((a, b) => closeness(b) - closeness(a))
    .slice(0, SHOWN_SIMILAR);
}

export const SORTS = {
  deadline: "Soonest deadline",
  price: "Lowest cost",
  name: "A–Z",
};
export type Sort = keyof typeof SORTS;
export const DEFAULT_SORT: Sort = "deadline";

export function readSort(value: string | null): Sort {
  return value !== null && Object.hasOwn(SORTS, value) ? (value as Sort) : DEFAULT_SORT;
}

/** Programs we can't tell apart keep their order. */
export function sortPrograms(programs: ProgramSummary[], sort: Sort, today: string) {
  if (sort === "name") {
    return programs.toSorted((a, b) => a.title.localeCompare(b.title));
  }
  const rank = sort === "price" ? priceRank : (p: ProgramSummary) => deadlineRank(p, today);
  return programs
    .map((program) => ({ program, rank: rank(program) }))
    .toSorted((a, b) => (a.rank === b.rank ? 0 : a.rank - b.rank))
    .map(({ program }) => program);
}

/** Programs with no known price come last. */
const priceRank = ({ priceUsd }: ProgramSummary) => priceUsd ?? Infinity;

/** By date, then open now or rolling, then a rough date like "Mid-January", then the rest. */
function deadlineRank({ deadlines, isOpen, keyFact }: ProgramSummary, today: string) {
  const deadline = nextDeadline(deadlines, today);
  if (deadline) return Date.parse(deadline);
  if (keyFact === CLOSED_NOW) return Infinity;
  if (isOpen) return Number.MAX_SAFE_INTEGER - 1;
  return keyFact ? Number.MAX_SAFE_INTEGER : Infinity;
}

export function readPage(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** The /explore address for these filters, leaving out anything not set. */
export function exploreUrl(filters: Filters, sort: Sort = DEFAULT_SORT, page = 1) {
  const params = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );
  if (sort !== DEFAULT_SORT) params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/explore?${query}` : "/explore";
}

export function countFilters(filters: Filters) {
  return Object.values(filters).filter((value) => value !== "").length;
}

/** `today` is YYYY-MM-DD. */
export function searchPrograms(
  programs: ProgramSummary[],
  filters: Filters,
  today: string,
) {
  const words = normalize(filters.q).split(/\s+/).filter(Boolean);
  const age = filters.age === "" ? null : Number(filters.age);
  const lastDeadline = addDays(today, DEADLINE_DAYS);

  return programs.filter((program) => {
    const { path, trade, cost, county, format, deadline } = filters;
    if (path === ALL_TRADES) {
      if (!TRADE_CATEGORIES.includes(program.category)) return false;
    } else if (path === DUAL_ENROLLMENT_PATH) {
      if (!program.dualEnrollment) return false;
    } else if (path && program.category !== path) return false;
    if (trade && !program.trades.some(({ key }) => key === trade)) return false;
    if (cost && program.cost !== cost) return false;
    if (county && program.county !== county) return false;
    if (format && program.format !== format) return false;
    // Unknown age limits stay in, so we don't hide a program that may fit. A
    // note above the results says so.
    if (age !== null && program.minAge !== null && age < program.minAge) return false;
    if (age !== null && program.maxAge !== null && age > program.maxAge) return false;
    if (
      deadline &&
      !program.deadlines.some((date) => date >= today && date <= lastDeadline)
    ) {
      return false;
    }
    if (words.length === 0) return true;
    const text = searchText(program);
    return words.every((word) => text.includes(word));
  });
}

function searchText(program: ProgramSummary) {
  return normalize(
    [
      program.title,
      program.provider,
      program.summary,
      program.category && CATEGORIES[program.category].label,
      // What many people still call it.
      program.category === "trade_school" && "trade school",
      // Other names colleges use for it.
      program.dualEnrollment && `${DUAL_ENROLLMENT} concurrent enrollment dual credit`,
      ...program.trades.map(({ name }) => name),
      program.location,
      program.county && `${program.county} County`,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/** Ignores capitals, accents and hyphens, so "pre college" finds "Pre-college". */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[-–—]/g, " ")
    .toLowerCase();
}

function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** One page of results. Pages past the end show the last page. */
export function paginate<T>(items: T[], page: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  return {
    items: items.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    page: current,
    pageCount,
  };
}

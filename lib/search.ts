import type { Trades } from "./data/reference";
import type { Program, Provider } from "./data/schema";
import {
  CATEGORIES,
  COST_LABELS,
  FORMAT_LABELS,
  formatAges,
  formatCost,
  formatLocation,
  formatPrice,
  formatTiming,
} from "./format";
import { describeVerified, type Verified } from "./verified";

// This runs in the browser, so it must not import the schemas or repository
// (types are fine).

export const PAGE_SIZE = 20;
export const AGES = [14, 15, 16, 17, 18, 19, 20, 21];
const DEADLINE_DAYS = 30;

/** One entry in /search-index.json: only what the cards and filters need. */
export type ProgramSummary = Pick<
  Program,
  "slug" | "title" | "summary" | "category"
> & {
  trades: { key: string; name: string }[];
  provider: string | null;
  cost: Program["cost"]["type"];
  costLabel: string;
  /** The actual price if we know it, like "$60/credit". */
  price: string;
  format: Program["location"]["format"];
  county: string | null;
  minAge: number | null;
  maxAge: number | null;
  /** Deadlines of offerings that aren't closed, as YYYY-MM-DD. */
  deadlines: string[];
  // Ready-to-show text for the card.
  ages: string;
  location: string;
  timing: string;
  verified: Verified | null;
};

export function summarize(
  program: Program,
  provider: Provider | null,
  trades: Trades,
  today: string,
): ProgramSummary {
  const { slug, title, summary, category, eligibility } = program;
  return {
    slug,
    title,
    summary,
    category,
    trades: program.trades.map((key) => ({ key, name: trades[key].name })),
    provider: provider?.name ?? null,
    cost: program.cost.type,
    costLabel: formatCost(program.cost),
    price: formatPrice(program.cost),
    format: program.location.format,
    county: program.location.county,
    minAge: eligibility.minAge,
    maxAge: eligibility.maxAge,
    deadlines: program.offerings.flatMap((offering) =>
      offering.status !== "closed" && offering.applicationDeadline !== null
        ? [offering.applicationDeadline]
        : [],
    ),
    ages: formatAges(eligibility),
    location: formatLocation(program.location),
    timing: formatTiming(program),
    verified:
      program.lastVerified === null
        ? null
        : describeVerified(program.lastVerified, today),
  };
}

export type Option = { value: string; label: string };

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
    path: labeled(
      mapValues(CATEGORIES, ({ label }) => label),
      programs.map((p) => p.category),
    ),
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

export function readPage(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** The /explore address for these filters, leaving out anything not set. */
export function exploreUrl(filters: Filters, page = 1) {
  const params = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );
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
    if (path && program.category !== path) return false;
    if (trade && !program.trades.some(({ key }) => key === trade)) return false;
    if (cost && program.cost !== cost) return false;
    if (county && program.county !== county) return false;
    if (format && program.format !== format) return false;
    // Unknown age limits stay in, so we don't hide a program that may fit. The
    // card says the ages aren't confirmed.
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

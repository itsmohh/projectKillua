import type { Trades } from "./data/reference";
import type { Program, Provider } from "./data/schema";
import { FIELD_GROUPS } from "./fields";
import {
  CATEGORIES,
  CLOSED_NOW,
  COST_LABELS,
  DUAL_ENROLLMENT,
  FORMAT_LABELS,
  comparablePrice,
  formatApplications,
  formatKeyFact,
  formatLocation,
  formatPrice,
  formatPriceNote,
  formatShortDate,
  formatWho,
} from "./format";
import { closestWord, queryWords, toWords, wordMatches, wordsForField } from "./search-words";
import { describeVerified, type Verified } from "./verified";

// This runs in the browser, so it must not import the schemas or repository
// (types are fine).

export const PAGE_SIZE = 18;
export const AGES = [14, 15, 16, 17, 18, 19, 20, 21];
const DEADLINE_DAYS = 30;

/** How our listings say a program is for people who left high school. */
const LEFT_SCHOOL = /^(haven't finished high school|left high school|out of school)/i;

/** The choices for the "Applications" filter. */
export const DEADLINES = { open: "Open now", soon: "Due in the next 30 days" };

/** Where someone is with high school. It decides more than age does. */
export const SCHOOL = {
  in_school: "In high school",
  finished: "Finished, or have a GED",
  left: "Left without a diploma",
};

/** One entry in /search-index.json: only what the cards and filters need. */
export type ProgramSummary = Pick<
  Program,
  "slug" | "title" | "summary" | "category" | "dualEnrollment"
> & {
  trades: Field[];
  provider: string | null;
  cost: Program["cost"]["type"];
  format: Program["location"]["format"];
  county: string | null;
  minAge: number | null;
  maxAge: number | null;
  /** School grades it's for. Null if we don't know. */
  grades: number[] | null;
  /** Needs a diploma or GED. Null if we don't know. */
  needsDiploma: boolean | null;
  /** Only for people who left high school without a diploma. */
  leftSchoolOnly: boolean;
  /** For sorting. See comparablePrice. */
  priceUsd: number | null;
  /** Confirmed to be taking applications now. */
  isOpen: boolean;
  /** Deadlines of offerings that aren't closed, as YYYY-MM-DD. */
  deadlines: string[];
  // Ready-to-show text for the card.
  /** The actual price if we know it, like "$60/credit". */
  price: string | null;
  /** What to add when the price is missing. */
  priceNote: string | null;
  /** "Open now", "Opens Jan 4, 2027" or "Closed right now". Null if we don't know. */
  applications: string | null;
  /** The next deadline, or why there isn't one. */
  keyFact: string | null;
  /** Who can apply, or null if the program doesn't say. */
  who: string | null;
  /** The next start date, for programs with no deadline to show. */
  starts: string | null;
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
    trades: program.trades.map((key) => ({ key, name: trades[key].name, group: trades[key].group })),
    provider: provider?.name ?? null,
    cost: program.cost.type,
    format: program.location.format,
    county: program.location.county,
    minAge: eligibility.minAge,
    maxAge: eligibility.maxAge,
    grades: eligibility.gradeLevels,
    needsDiploma: eligibility.diplomaOrGedRequired,
    leftSchoolOnly: (eligibility.otherRequirements ?? []).some((rule) => LEFT_SCHOOL.test(rule)),
    priceUsd: comparablePrice(program.cost),
    isOpen: program.status !== "closed" && program.offerings.some(({ status }) => status === "open"),
    deadlines,
    price: formatPrice(program.cost, program.job),
    priceNote: formatPriceNote(program.cost),
    applications: formatApplications(program),
    keyFact: formatKeyFact(program, nextDeadline(deadlines, today)),
    who: formatWho(eligibility),
    starts: formatNextStart(program, today),
    location: formatLocation(program.location),
    verified:
      program.lastVerified === null
        ? null
        : describeVerified(program.lastVerified, today),
  };
}

/** "Starts Mar 2, 2027", or null if we don't know of a start still to come. */
function formatNextStart({ status, offerings }: Program, today: string) {
  if (status === "closed") return null;
  const dates = offerings.flatMap((o) => (o.status !== "closed" && o.startDate ? [o.startDate] : []));
  const next = nextDeadline(dates, today);
  return next && `Starts ${formatShortDate(next)}`;
}

/** The soonest deadline that hasn't passed. */
export function nextDeadline(deadlines: string[], today: string): string | null {
  return deadlines.filter((date) => date >= today).toSorted()[0] ?? null;
}

/** `under` is the heading it goes below in a long list. */
export type Option = { value: string; label: string; under?: string };

/** The value of the "path" filter that means career training and apprenticeships. */
export const ALL_TRADES = "trades";
/** The value of the "path" filter that means college classes during high school. */
export const DUAL_ENROLLMENT_PATH = "dual_enrollment";
const TRADE_CATEGORIES: ProgramSummary["category"][] = [
  "trade_school",
  "vocational_high_school",
  "pre_apprenticeship",
  "apprenticeship",
  "summer_trade_camp",
];

/** Career training and apprenticeships, but not pre-college or youth programs. */
export function isTraining({ category }: ProgramSummary) {
  return TRADE_CATEGORIES.includes(category);
}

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
  const fields = new Map(programs.flatMap((p) => p.trades).map((field) => [field.key, field]));

  return {
    path: [
      ...(programs.some(isTraining)
        ? [{ value: ALL_TRADES, label: "Career training and apprenticeships" }]
        : []),
      ...labeled(
        { ...mapValues(CATEGORIES, ({ label }) => label), summer_job: "Summer jobs & paid internships" },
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
    trade: Object.entries(FIELD_GROUPS).flatMap(([group, under]) => {
      const inGroup = [...fields.values()]
        .filter((field) => field.group === group)
        .map(({ key, name }) => ({ value: key, label: name, under }))
        .sort((a, b) => a.label.localeCompare(b.label));
      return inGroup.length > 1
        ? [{ value: group, label: `All ${under.toLowerCase()}`, under }, ...inGroup]
        : inGroup;
    }),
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
  "q" | "path" | "trade" | "cost" | "age" | "school" | "county" | "format" | "deadline",
  string
>;

export const NO_FILTERS: Filters = {
  q: "",
  path: "",
  trade: "",
  cost: "",
  age: "",
  school: "",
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
    school: Object.hasOwn(SCHOOL, read("school")) ? read("school") : "",
    county: pick("county"),
    format: pick("format"),
    deadline: Object.hasOwn(DEADLINES, read("deadline")) ? read("deadline") : "",
  };
}

const SHOWN_SIMILAR = 3;

/**
 * Others with a shared trade, or of the same type if the program has no trade.
 * The same type and then the same county come first, and so do free and paid
 * programs when this one charges. If no other program shares
 * the trade, ones from the same group of fields, like healthcare.
 */
export function similarPrograms(programs: ProgramSummary[], slug: string) {
  const program = programs.find((p) => p.slug === slug);
  if (!program) return [];
  const trades = program.trades.map(({ key }) => key);
  const isSameType = (p: ProgramSummary) => p.category === program.category;
  const closeness = (p: ProgramSummary) =>
    (program.cost === "paid" && (p.cost === "free" || p.cost === "paid_to_learn") ? 4 : 0) +
    (isSameType(p) ? 2 : 0) + (p.county !== null && p.county === program.county ? 1 : 0);
  const others = programs.filter((p) => p.slug !== slug && p.applications !== CLOSED_NOW);
  const sameTrade = others.filter((p) => p.trades.some(({ key }) => trades.includes(key)));
  const groups = program.trades.map(({ group }) => group);
  const sameGroup = () => others.filter((p) => p.trades.some(({ group }) => groups.includes(group)));
  const similar =
    trades.length === 0 ? others.filter(isSameType) : sameTrade.length > 0 ? sameTrade : sameGroup();
  return similar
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
function deadlineRank({ deadlines, isOpen, applications, keyFact }: ProgramSummary, today: string) {
  const deadline = nextDeadline(deadlines, today);
  if (deadline) return Date.parse(deadline);
  if (applications === CLOSED_NOW) return Infinity;
  if (isOpen) return Number.MAX_SAFE_INTEGER - 1;
  return keyFact || applications ? Number.MAX_SAFE_INTEGER : Infinity;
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

/** Whether a program is for someone at this point in school, as far as we know. */
function fitsSchool(
  { category, needsDiploma, leftSchoolOnly, grades }: ProgramSummary,
  school: string,
): "yes" | "no" | "unknown" {
  // These are for people who are still in school.
  const forStudents =
    category === "pre_college" || category === "vocational_high_school" || grades !== null;
  const known = needsDiploma === null ? "unknown" : "yes";
  if (school === "in_school") {
    if (needsDiploma || leftSchoolOnly) return "no";
    return forStudents ? "yes" : known;
  }
  if (school === "finished") return forStudents || leftSchoolOnly ? "no" : known;
  if (school === "left") return forStudents || needsDiploma ? "no" : known;
  return "yes";
}

/**
 * Whether the program posts rules that say this person fits. For age that means a
 * youngest age. Only ever used on programs whose rules don't leave them out.
 */
export function isConfirmedFit(program: ProgramSummary, { age, school }: Filters) {
  return (age === "" || program.minAge !== null) && fitsSchool(program, school) === "yes";
}

/** Programs that confirm this person fits go first. Otherwise keeps the order. */
export function confirmedFirst(programs: ProgramSummary[], filters: Filters) {
  return [
    ...programs.filter((program) => isConfirmedFit(program, filters)),
    ...programs.filter((program) => !isConfirmedFit(program, filters)),
  ];
}

/** Open, and not past its last deadline since the site was built. */
function canApplyNow({ isOpen, deadlines }: ProgramSummary, today: string) {
  return isOpen && (deadlines.length === 0 || nextDeadline(deadlines, today) !== null);
}

/** `today` is YYYY-MM-DD. */
export function searchPrograms(
  programs: ProgramSummary[],
  filters: Filters,
  today: string,
) {
  const words = queryWords(filters.q);
  const age = filters.age === "" ? null : Number(filters.age);
  const lastDeadline = addDays(today, DEADLINE_DAYS);

  return programs.filter((program) => {
    const { path, trade, cost, county, format, deadline } = filters;
    if (path === ALL_TRADES) {
      if (!isTraining(program)) return false;
    } else if (path === DUAL_ENROLLMENT_PATH) {
      if (!program.dualEnrollment) return false;
    } else if (path && program.category !== path) return false;
    // A career field, or a whole group of them like "healthcare".
    if (trade && !program.trades.some(({ key, group }) => key === trade || group === trade)) {
      return false;
    }
    if (cost && program.cost !== cost) return false;
    if (county && program.county !== county) return false;
    if (format && program.format !== format) return false;
    // Unknown age limits stay in, so we don't hide a program that may fit. A
    // note above the results says so.
    if (age !== null && program.minAge !== null && age < program.minAge) return false;
    if (age !== null && program.maxAge !== null && age > program.maxAge) return false;
    if (fitsSchool(program, filters.school) === "no") return false;
    if (deadline === "open" && !canApplyNow(program, today)) return false;
    if (
      deadline === "soon" &&
      !program.deadlines.some((date) => date >= today && date <= lastDeadline)
    ) {
      return false;
    }
    const known = programWords(program);
    return words.every((word) => known.some((inText) => wordMatches(word, inText)));
  });
}

/**
 * The search with misspelled words fixed, or null if there's nothing to fix.
 * Only for searches that find nothing.
 */
export function correctSearch(programs: ProgramSummary[], q: string) {
  const known = new Set(programs.flatMap(programWords));
  const words = queryWords(q);
  const fixed = words.map((word) =>
    [...known].some((inText) => wordMatches(word, inText)) ? word : closestWord(word, known),
  );
  return fixed.includes(null) || fixed.join(" ") === words.join(" ") ? null : fixed.join(" ");
}

export type Field = { key: string; name: string; group: string };

/**
 * Career fields that fit a search, even ones with no programs yet. `anyWord` also
 * finds "welding" in "welding newark", for when nothing matches both.
 */
export function searchFields(fields: Field[], q: string, anyWord = false) {
  const words = queryWords(q);
  if (words.length === 0) return [];
  return fields.filter(({ key, name, group }) => {
    const known = toWords(`${name} ${wordsForField(key, group)}`);
    const fits = (word: string) => known.some((inText) => wordMatches(word, inText));
    return anyWord ? words.some(fits) : words.every(fits);
  });
}

const wordCache = new WeakMap<ProgramSummary, string[]>();

/** Every word a search can find this program by. */
function programWords(program: ProgramSummary) {
  const saved = wordCache.get(program);
  if (saved) return saved;
  const { category, cost } = program;
  const words = toWords(
    [
      program.title,
      program.provider,
      // "It" is a word in almost every summary, and never means IT there.
      program.summary?.replace(/\bit\b/gi, ""),
      // What many people still call career training.
      category === "trade_school" ? "trade vocational" : category && CATEGORIES[category].label,
      category === "summer_job" && "summer jobs youth employment work internships",
      category === "vocational_high_school" && "trade vo-tech shared-time",
      // Other names colleges use for it.
      program.dualEnrollment && `${DUAL_ENROLLMENT} concurrent enrollment dual credit`,
      (cost === "free" || cost === "paid_to_learn") && COST_LABELS[cost],
      ...program.trades.map(({ key, name, group }) => `${name} ${wordsForField(key, group)}`),
      program.location,
      program.county && `${program.county} County`,
    ]
      .filter(Boolean)
      .join(" "),
  );
  wordCache.set(program, words);
  return words;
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

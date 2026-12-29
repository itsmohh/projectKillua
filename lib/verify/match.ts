/** Mechanical checks that a page's words back up a fact. No AI, no guessing. */

const MIN_EXCERPT_WORDS = 2;

/** Same words, whatever the spacing or style of quotes and dashes. */
export function normalize(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "")
    .replace(/[‘’‚‛′`]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐‑‒–—―−]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+([,.;:!?)])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whether the excerpt is on the page word for word. */
export function hasExcerpt(pageText: string, excerpt: string) {
  const page = normalize(pageText);
  const quote = normalize(excerpt);
  if (quote.split(/[ -]/).filter((word) => /\w/.test(word)).length < MIN_EXCERPT_WORDS) {
    return false;
  }
  for (let at = page.indexOf(quote); at !== -1; at = page.indexOf(quote, at + 1)) {
    // "Tuition is $50" isn't an excerpt of "Tuition is $500" or "$50,000".
    const before = page.slice(0, at);
    const after = page.slice(at + quote.length);
    const cutsStart =
      (/^[\p{L}\p{N}]/u.test(quote) && /[\p{L}\p{N}]$/u.test(before)) ||
      (/^\d/.test(quote) && /[$\d][.,]?$/.test(before));
    const cutsEnd =
      (/[\p{L}\p{N}]$/u.test(quote) && /^[\p{L}\p{N}]/u.test(after)) ||
      (/\d$/.test(quote) && /^[.,]\d/.test(after));
    if (!cutsStart && !cutsEnd) return true;
  }
  return false;
}

const MONTHS =
  "january february march april may june july august september october november december".split(" ");
const MONTH_NAME = MONTHS.map((m) => (m === "may" ? m : `${m.slice(0, 3)}(?:${m.slice(3)}|t)?`)).join("|");
const MONTH_FIRST = new RegExp(`\\b(${MONTH_NAME})\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{4})\\b)?`, "gi");
/** "July 6-16, 2027" is two dates. */
const DAY_RANGE = new RegExp(`\\b(${MONTH_NAME})\\.? (\\d{1,2})-(\\d{1,2})\\b(?:,? (\\d{4})\\b)?`, "gi");
const DAY_FIRST = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (${MONTH_NAME})\\b\\.?(?:,? (\\d{4})\\b)?`, "gi");
const ISO = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g;
const SLASHES = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g;

type FoundDate = { month: number; day: number; year: number | null };

function findDates(text: string) {
  const dates: FoundDate[] = [];
  const monthNumber = (name: string) =>
    MONTHS.findIndex((month) => month.startsWith(name.slice(0, 3).toLowerCase())) + 1;
  const add = (month: number, day: string, year?: string) => {
    const full = year && (year.length === 2 ? `20${year}` : year);
    dates.push({ month, day: Number(day), year: full ? Number(full) : null });
    return " ";
  };
  const rest = normalize(text)
    .replace(ISO, (_, y, m, d) => add(Number(m), d, y))
    .replace(SLASHES, (_, m, d, y) => add(Number(m), d, y))
    .replace(DAY_RANGE, (_, m, from, to, y) => add(monthNumber(m), from, y) + add(monthNumber(m), to, y))
    .replace(MONTH_FIRST, (_, m, d, y) => add(monthNumber(m), d, y))
    .replace(DAY_FIRST, (_, d, m, y) => add(monthNumber(m), d, y));
  return { dates, rest };
}

/**
 * Whether the evidence gives this date (YYYY-MM-DD). If the date is written
 * without a year, the year has to be somewhere else in the evidence, because a
 * page can still show last year's deadline.
 */
export function hasDate(evidence: string, date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const { dates, rest } = findDates(evidence);
  const otherYears = [
    ...dates.flatMap((d) => (d.year === null ? [] : [d.year])),
    ...findNumbers(rest),
  ];
  return dates.some(
    (d) =>
      d.month === month &&
      d.day === day &&
      (d.year === null ? otherYears.includes(year) : d.year === year),
  );
}

const WORDS =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
const GRADES: Record<string, number> = {
  freshman: 9, freshmen: 9, sophomore: 10, junior: 11, senior: 12,
  sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12,
};

function findNumbers(text: string) {
  const digits = [...text.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)].map(([number]) =>
    Number(number.replaceAll(",", "")),
  );
  const words = (text.toLowerCase().match(/[a-z]+/g) ?? [])
    .map((word) => WORDS.indexOf(word))
    .filter((number) => number !== -1);
  return [...digits, ...words];
}

/** Whether the evidence names every month in our text, with the same "early", "mid" or "late". */
export function sameMonths(evidence: string, text: string) {
  const months = (value: string) =>
    [...normalize(value).toLowerCase().matchAll(new RegExp(`(?:\\b(early|mid|late)[- ])?\\b(${MONTH_NAME})\\b`, "g"))].map(
      ([, part, month]) => `${part ?? ""} ${month.slice(0, 3)}`,
    );
  const wanted = months(text);
  const found = months(evidence);
  return wanted.length > 0 && wanted.every((month) => found.includes(month));
}

/** Whether the evidence says people can apply now, not just that a program exists. */
export function saysOpen(evidence: string) {
  const text = normalize(evidence);
  return (
    /\b(apply|register|enroll) (now|today|any ?time)\b/i.test(text) ||
    /\b(applications?|registration|enrollment)\b[^.!?]{0,40}\b(now open|open now|(is|are) (now )?open)\b/i.test(text) ||
    /\bapplications open!/i.test(text) ||
    /\bapplications?\b[^.!?]{0,40}\b(is|are) (available now|now available)\b/i.test(text) ||
    /\b(now|currently) accepting applications\b/i.test(text) ||
    /\bat any time before the (application )?deadline\b/i.test(text)
  );
}

/** Whether the evidence gives this number, not counting parts of dates. */
export function hasNumber(evidence: string, number: number) {
  return findNumbers(findDates(evidence).rest).includes(number);
}

/** Whether the evidence gives this amount as money. Zero can be "free". */
export function hasAmount(evidence: string, amount: number) {
  const text = normalize(evidence);
  if (
    amount === 0 &&
    /(?<!feel )\b(free|no (cost|charge|tuition|fees?)|tuition-free|at no cost|costs? nothing)\b/i.test(text)
  ) {
    return true;
  }
  return [
    ...text.matchAll(/\$ ?(\d+(?:,\d{3})*(?:\.\d+)?)/g),
    ...text.matchAll(/(\d+(?:,\d{3})*(?:\.\d+)?) ?(?:dollars|usd)\b/gi),
  ].some(([, number]) => Number(number.replaceAll(",", "")) === amount);
}

/** Whether the evidence says the pay is by the hour, or a stipend. */
export function saysPayType(evidence: string, type: string) {
  const text = normalize(evidence);
  return type === "hourly"
    ? /(\b(per|an|a|each) |\/ ?)(hour|hr)\b|\bhourly\b/i.test(text)
    : /\bstipends?\b/i.test(text);
}

/** Whether the evidence gives these school grades, as "9-12", "9th" or "juniors". */
export function hasGrades(evidence: string, grades: number[]) {
  const text = normalize(evidence).toLowerCase();
  const found = new Set(
    [...text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\b/g)].map(([, n]) => Number(n)),
  );
  for (const [word, grade] of Object.entries(GRADES)) {
    if (new RegExp(`\\b${word}s?\\b`).test(text)) found.add(grade);
  }
  // A range counts only when the evidence writes it as one.
  for (const [, from, to] of text.matchAll(
    /\b(\d{1,2})(?:st|nd|rd|th)?(?: grade)?(?:-| to | through )(\d{1,2})(?:st|nd|rd|th)?\b/g,
  )) {
    for (let grade = Number(from); grade <= Number(to) && grade <= 12; grade++) found.add(grade);
  }
  return grades.every((grade) => found.has(grade));
}

/** Numbers and dates in a piece of our own text that the evidence doesn't have. */
export function missingNumbers(evidence: string, text: string) {
  const { dates, rest } = findDates(text);
  const inEvidence = findDates(evidence);
  const numbers = findNumbers(inEvidence.rest);
  const evidenceYears = inEvidence.dates.map((d) => d.year);
  // Only digits: "one-on-one" or "a second chance" aren't facts to check.
  const missing = (rest.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) ?? []).filter((n) => {
    const number = Number(n.replaceAll(",", ""));
    return !numbers.includes(number) && !evidenceYears.includes(number);
  });
  const missingDates = dates
    .filter(
      (date) =>
        !inEvidence.dates.some(
          (d) =>
            d.month === date.month &&
            d.day === date.day &&
            (date.year === null || d.year === date.year),
        ),
    )
    .map((d) => `${d.month}/${d.day}${d.year === null ? "" : `/${d.year}`}`);
  return [...missing, ...missingDates];
}

import type { Program } from "./data/schema";

/** "summer" anywhere in the title or in one of the terms. */
const isSummer = ({ title, category, offerings }: Program) =>
  category === "summer_trade_camp" ||
  // A trade school that starts a class in June isn't a summer program.
  (category !== "trade_school" &&
    category !== "apprenticeship" &&
    [title, ...offerings.map(({ term }) => term)].some((words) => /summer/i.test(words ?? "")));

/** Listings have no field for this, so it goes by the title and what you earn. */
const isDualEnrollment = (program: Program) =>
  program.category === "pre_college" &&
  !isSummer(program) &&
  /college (credit|course)|dual enrollment|early college/i.test(
    `${program.title} ${program.credentialEarned ?? ""}`,
  );

/** Whether the listing's own ages or grades say someone aged 14 to 17 can join. */
function takesAges14To17({ eligibility }: Program) {
  const { minAge, maxAge, gradeLevels, diplomaOrGedRequired } = eligibility;
  if (diplomaOrGedRequired) return false;
  if (minAge !== null || maxAge !== null) return (minAge ?? 0) <= 17 && (maxAge ?? 99) >= 14;
  return gradeLevels?.some((grade) => grade >= 9) ?? false;
}

const hasNoAges = ({ eligibility: { minAge, maxAge, gradeLevels, diplomaOrGedRequired } }: Program) =>
  minAge === null && maxAge === null && gradeLevels === null && !diplomaOrGedRequired;

const VALUES: { name: string; matches: (program: Program) => boolean }[] = [
  { name: "Free", matches: ({ cost }) => cost.type === "free" },
  { name: "Get paid to learn", matches: ({ cost }) => cost.type === "paid_to_learn" },
  { name: "Open to ages 14–17", matches: takesAges14To17 },
  { name: "Summer programs", matches: isSummer },
  { name: "Dual enrollment", matches: isDualEnrollment },
  { name: "Apprenticeships", matches: ({ category }) => category === "apprenticeship" },
];

/**
 * How many listings serve each thing we exist to help with, in Markdown, so the
 * weakest one is easy to see. One listing can count toward several.
 */
export function valuesCoverage(programs: Program[]): string[] {
  const published = programs.filter(({ status }) => status === "published");
  const drafts = programs.filter(({ status }) => status === "draft");
  const rows = VALUES.map(({ name, matches }) => ({
    name,
    listed: published.filter(matches).length,
    drafts: drafts.filter(matches).length,
  }));
  const fewest = Math.min(...rows.map(({ listed }) => listed));
  const weakest = rows.filter(({ listed }) => listed === fewest).map(({ name }) => name);
  // Oldest check first, so the updater works through all of them.
  const noAges = published
    .filter(hasNoAges)
    .toSorted((a, b) => (a.lastVerified ?? "").localeCompare(b.lastVerified ?? ""))
    .map(({ slug }) => slug);
  const dual = published.filter(isDualEnrollment).map(({ slug }) => slug);

  return [
    "## Values coverage",
    "",
    `**Weakest: ${weakest.join(", ")}** (${fewest} of ${published.length} published programs)`,
    "",
    "| | Published | Drafts |",
    "|---|---|---|",
    ...rows.map(({ name, listed, drafts }) => `| ${name} | ${listed} | ${drafts} |`),
    "",
    "A program can count in more than one row.",
    "",
    `- Ages 14–17 counts only programs whose listing gives an age or grade that fits. ${noAges.length} more don't give either.`,
    `- Missing an age or grade, longest since checked first: ${noAges.join(", ") || "none"}.`,
    `- Dual enrollment goes by wording, so check it: ${dual.join(", ") || "none"}.`,
  ];
}

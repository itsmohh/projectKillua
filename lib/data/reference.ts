import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { formatDate } from "../format";
import { FIELD_GROUPS } from "../fields";
import { daysBetween } from "./dates";
import { FRESH_DAYS } from "./limits";
import { sourceSchema, type Source } from "./schema";

/** Shared by real and example listings, so there's one copy. */
export const REFERENCE_DIR = path.join(process.cwd(), "data", "reference");

const text = z.string().trim().min(1);
const tradeKey = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
/** Standard Occupational Classification: jobs. */
export const socCode = z.string().regex(/^\d{2}-\d{4}$/, "Use a code like 47-2111");
/** Classification of Instructional Programs: school programs. */
export const cipCode = z.string().regex(/^\d{2}\.\d{4}$/, "Use a code like 46.0302");

type FieldGroup = keyof typeof FIELD_GROUPS;

const tradeSchema = z
  .strictObject({
    name: text,
    group: z.enum(Object.keys(FIELD_GROUPS) as [FieldGroup, ...FieldGroup[]]),
    /**
     * True while we only collect leads for it. It has no page, its leads are left
     * out of the updater's list, and no program may use it yet.
     */
    onHold: z.boolean(),
    /** What people in this trade do, in our words. From the BLS job description. */
    work: text,
    /** Job codes and their official titles. The first is the main job. */
    soc: z.record(socCode, text).refine((codes) => Object.keys(codes).length > 0),
    /** Our short name for each job, to label its pay. Needed if there's more than one. */
    jobNames: z.record(socCode, text).optional(),
    /**
     * School program codes and their official titles. Empty when the government's
     * list matches no school program to the job.
     */
    cip: z.record(cipCode, text),
  })
  .refine(
    ({ soc, jobNames = {} }) => {
      const jobs = Object.keys(soc);
      const named = Object.keys(jobNames);
      return named.every((code) => code in soc) && (jobs.length === 1 || named.length === jobs.length);
    },
    { path: ["jobNames"], message: "Name every job, so each one's pay has a label" },
  );

export const tradesSchema = z.strictObject({
  /** Where the official codes and titles come from. */
  sources: z.array(sourceSchema).min(1),
  trades: z.record(tradeKey, tradeSchema),
});

/** The levels BLS uses for what a job usually takes, in its own words. */
export const ENTRY_EDUCATION = [
  "Doctoral or professional degree",
  "Master's degree",
  "Bachelor's degree",
  "Associate's degree",
  "Postsecondary nondegree award",
  "Some college, no degree",
  "High school diploma or equivalent",
  "No formal educational credential",
] as const;
export const ENTRY_EXPERIENCE = ["5 years or more", "Less than 5 years", "None"] as const;
export const ENTRY_TRAINING = [
  "Internship/residency",
  "Apprenticeship",
  "Long-term on-the-job training",
  "Moderate-term on-the-job training",
  "Short-term on-the-job training",
  "None",
] as const;

const entryNeedsSchema = z.strictObject({
  education: z.enum(ENTRY_EDUCATION),
  experience: z.enum(ENTRY_EXPERIENCE),
  training: z.enum(ENTRY_TRAINING),
});
export type EntryNeeds = z.infer<typeof entryNeedsSchema>;

const wage = z.number().positive().nullable();

const occupationSchema = z
  .strictObject({
    soc: socCode,
    title: text,
    /** Jobs in the state. Null when BLS doesn't publish a figure. */
    employment: z.int().positive().nullable(),
    hourlyMedian: wage,
    /** One in ten workers earns less than this. It isn't a starting wage. */
    annual10th: wage,
    annualMedian: wage,
    /** One in ten workers earns more than this. */
    annual90th: wage,
    /** What people usually need to start in this job, across the country. */
    entry: entryNeedsSchema,
    /** The BLS series IDs these figures came from. */
    seriesIds: z.array(text).min(1),
  })
  .refine(
    ({ annual10th, annualMedian, annual90th }) => {
      const wages = [annual10th, annualMedian, annual90th].filter(
        (value) => value !== null,
      );
      return wages.every((value, i) => i === 0 || wages[i - 1] <= value);
    },
    { path: ["annualMedian"], message: "Wages aren't in order (10th, median, 90th)" },
  );

export const occupationsSchema = z.strictObject({
  state: z.string().regex(/^[A-Z]{2}$/),
  /** BLS estimates are for May of this year. */
  year: z.int().min(2020),
  sourceUrl: z.url({ protocol: /^https$/ }),
  /** Where each job's `entry` comes from, and the year it describes. */
  educationSourceUrl: z.url({ protocol: /^https$/ }),
  educationYear: z.int().min(2020),
  retrievedAt: z.iso.date(),
  occupations: z.array(occupationSchema).min(1),
});

/**
 * New Jersey's license rules for one trade. Null means we couldn't confirm it.
 * With no rule, the trade page leaves out the whole section.
 */
const licenseSchema = z.strictObject({
  /** Whether you need a license, and for what. */
  rule: text.nullable(),
  /** The license the steps lead to, like "master plumber license". */
  name: text.nullable(),
  /** What the law asks for, in order. */
  steps: z.array(text).min(1).nullable(),
  /** The state board that gives it. */
  board: text.nullable(),
  sources: z.array(sourceSchema),
  lastVerified: z.iso.date().nullable(),
});

export const licensesSchema = z.record(tradeKey, licenseSchema);

export type License = z.infer<typeof licenseSchema>;
export type Licenses = z.infer<typeof licensesSchema>;

/** The facts we have about a license, as its sources must list in `supports`. */
export function licenseFacts({ rule, name, steps, board }: License) {
  return filled({ rule, name, steps, board });
}

export const AID_GROUPS = ["earn", "free_training", "apply", "grants"] as const;

/** A way to pay for training or college. Null means we couldn't confirm it. */
const aidSchema = z.strictObject({
  id: tradeKey,
  name: text,
  group: z.enum(AID_GROUPS),
  what: text,
  who: text.nullable(),
  amount: text.nullable(),
  how: text.nullable(),
  /** The guide stops showing each one once it has passed. */
  deadlines: z.array(z.strictObject({ label: text, date: z.iso.date() })),
  /** True while the state says its deadlines may change. The guide then says so. */
  deadlinesUnderReview: z.boolean(),
  /** The official page about it. */
  url: z.url({ protocol: /^https$/ }),
  sources: z.array(sourceSchema).min(1),
  lastVerified: z.iso.date(),
});

export type Aid = z.infer<typeof aidSchema>;

export function aidFacts(aid: Aid) {
  const { what, who, amount, how, deadlines, url } = aid;
  const dates = deadlines.map(({ label, date }) => `${label}: ${formatDate(date)}`);
  return filled({
    what,
    who,
    amount,
    how,
    deadlines: dates.length > 0 ? dates : null,
    deadlinesUnderReview: aid.deadlinesUnderReview || null,
    url,
  });
}

function filled(fields: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null));
}

/** One thing a page of ours explains, like "Apprenticeships explained". */
const guideFactSchema = z.strictObject({
  id: tradeKey,
  /** A list when the page shows it as bullets. */
  text: z.union([text, z.array(text).min(1)]),
  sources: z.array(sourceSchema).min(1),
  lastVerified: z.iso.date(),
});

export type GuideFact = z.infer<typeof guideFactSchema>;

/** Each file of them. */
export const GUIDES = ["apprenticeships", "working-under-18"] as const;
export type GuideName = (typeof GUIDES)[number];
export type Guides = Partial<Record<GuideName, GuideFact[]>>;

/** Reference records nobody has checked for a while, as messages. */
export function staleReference(
  { licenses, aid, guides }: { licenses: Licenses; aid: Aid[]; guides: Guides },
  today: string,
): string[] {
  const records: [string, string | null][] = [
    ...Object.entries(licenses).map(([trade, { lastVerified }]): [string, string | null] => [
      `licenses.json: ${trade}`,
      lastVerified,
    ]),
    ...aid.map(({ id, lastVerified }): [string, string] => [`aid.json: ${id}`, lastVerified]),
    ...Object.entries(guides).flatMap(([name, facts]) =>
      facts.map(({ id, lastVerified }): [string, string] => [`${name}.json: ${id}`, lastVerified]),
    ),
  ];
  return records.flatMap(([name, lastVerified]) =>
    lastVerified !== null && daysBetween(lastVerified, today) > FRESH_DAYS
      ? [`reference/${name} was last verified on ${lastVerified}`]
      : [],
  );
}

export type Trades = z.infer<typeof tradesSchema>["trades"];

/** The trades we list programs for. */
export function openTrades(trades: Trades): Trades {
  return Object.fromEntries(Object.entries(trades).filter(([, { onHold }]) => !onHold));
}

export type OccupationsFile = z.infer<typeof occupationsSchema>;
export type Occupation = OccupationsFile["occupations"][number];

export function readTrades(referenceDir = REFERENCE_DIR): Trades {
  return tradesSchema.parse(readJson(referenceDir, "trades.json")).trades;
}

export function readOccupations(referenceDir = REFERENCE_DIR): OccupationsFile {
  return occupationsSchema.parse(readJson(referenceDir, "occupations.json"));
}

export function readLicenses(referenceDir = REFERENCE_DIR): Licenses {
  return licensesSchema.parse(readJson(referenceDir, "licenses.json"));
}

export function readAid(referenceDir = REFERENCE_DIR): Aid[] {
  return z.array(aidSchema).parse(readJson(referenceDir, "aid.json"));
}

export function readGuide(name: GuideName, referenceDir = REFERENCE_DIR): GuideFact[] {
  return z.array(guideFactSchema).parse(readJson(referenceDir, `${name}.json`));
}

export function readGuides(): Guides {
  return Object.fromEntries(GUIDES.map((name) => [name, readGuide(name)]));
}

/** Problems with the reference files, as messages. */
export function checkReference(referenceDir = REFERENCE_DIR): string[] {
  const errors: string[] = [];
  const check = <T>(name: string, schema: z.ZodType<T>): T | null => {
    try {
      const result = schema.safeParse(readJson(referenceDir, name));
      if (result.success) return result.data;
      for (const issue of result.error.issues) {
        errors.push(`reference/${name}: ${issue.path.join(".")}: ${issue.message}`);
      }
    } catch (error) {
      errors.push(`reference/${name}: ${(error as Error).message}`);
    }
    return null;
  };

  const trades = check("trades.json", tradesSchema)?.trades;
  const occupations = check("occupations.json", occupationsSchema)?.occupations;
  const aid = check("aid.json", z.array(aidSchema)) ?? [];
  for (const item of aid) {
    const fail = (message: string) => errors.push(`reference/aid.json: ${item.id}: ${message}`);
    checkSupports(Object.keys(aidFacts(item)), item, fail);
    if (aid.filter(({ id }) => id === item.id).length > 1) fail("used more than once");
  }

  for (const name of GUIDES) {
    const guide = check(`${name}.json`, z.array(guideFactSchema)) ?? [];
    for (const item of guide) {
      const fail = (message: string) => errors.push(`reference/${name}.json: ${item.id}: ${message}`);
      checkSupports(["text"], item, fail);
      if (guide.filter(({ id }) => id === item.id).length > 1) fail("used more than once");
    }
  }

  const licenses = check("licenses.json", licensesSchema);
  if (trades && licenses) {
    const fail = (message: string) => errors.push(`reference/licenses.json: ${message}`);
    for (const trade of Object.keys(trades)) {
      if (!licenses[trade] && !trades[trade].onHold) fail(`${trade} is missing`);
    }
    for (const [trade, license] of Object.entries(licenses)) {
      if (!trades[trade]) fail(`${trade} isn't in trades.json`);
      const facts = Object.keys(licenseFacts(license));
      checkSupports(facts, license, (message) => fail(`${trade}: ${message}`));
      if (facts.length > 0 && license.lastVerified === null) fail(`${trade}: lastVerified is missing`);
    }
  }
  if (trades && occupations) {
    const wanted = socTitles(trades);
    const found = new Map(occupations.map(({ soc, title }) => [soc, title]));
    for (const [soc, title] of wanted) {
      if (found.get(soc) !== title) {
        errors.push(
          `reference/occupations.json: ${soc} (${title}) is missing or has another title. Run npm run ingest:bls.`,
        );
      }
    }
    for (const soc of found.keys()) {
      if (!wanted.has(soc)) {
        errors.push(`reference/occupations.json: ${soc} isn't used by any trade`);
      }
    }
  }
  return errors;
}

/** Every fact needs a source, and every source must point at a real fact. */
function checkSupports(
  facts: string[],
  { sources }: { sources: Source[] },
  fail: (message: string) => void,
) {
  const supported = new Set(sources.flatMap(({ supports }) => supports));
  for (const fact of facts) {
    if (!supported.has(fact)) fail(`${fact} has no source`);
  }
  for (const fact of supported) {
    if (!facts.includes(fact)) fail(`a source supports "${fact}", which isn't filled in`);
  }
}

/** Every job code the trades use, with its title. */
export function socTitles(trades: Trades): Map<string, string> {
  return new Map(Object.values(trades).flatMap(({ soc }) => Object.entries(soc)));
}

function readJson(dir: string, name: string): unknown {
  const file = path.join(dir, name);
  if (!existsSync(file)) throw new Error("file is missing");
  return JSON.parse(readFileSync(file, "utf8"));
}

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { daysBetween } from "./dates";
import { FRESH_DAYS } from "./limits";
import { sourceSchema } from "./schema";

/** Shared by real and example listings, so there's one copy. */
export const REFERENCE_DIR = path.join(process.cwd(), "data", "reference");

const text = z.string().trim().min(1);
const tradeKey = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
/** Standard Occupational Classification: jobs. */
export const socCode = z.string().regex(/^\d{2}-\d{4}$/, "Use a code like 47-2111");
/** Classification of Instructional Programs: school programs. */
export const cipCode = z.string().regex(/^\d{2}\.\d{4}$/, "Use a code like 46.0302");

const tradeSchema = z.strictObject({
  name: text,
  /** What people in this trade do, in our words. From the BLS job description. */
  work: text,
  /** Job codes and their official titles. The first is the main job. */
  soc: z.record(socCode, text).refine((codes) => Object.keys(codes).length > 0),
  /** School program codes and their official titles. */
  cip: z.record(cipCode, text).refine((codes) => Object.keys(codes).length > 0),
});

export const tradesSchema = z.strictObject({
  /** Where the official codes and titles come from. */
  sources: z.array(sourceSchema).min(1),
  trades: z.record(tradeKey, tradeSchema),
});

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
  return Object.entries({ rule, name, steps, board })
    .filter(([, value]) => value !== null)
    .map(([fact]) => fact);
}

/** License rules that nobody has checked for a while, as messages. */
export function staleLicenses(licenses: Licenses, today: string): string[] {
  return Object.entries(licenses).flatMap(([trade, { lastVerified }]) =>
    lastVerified !== null && daysBetween(lastVerified, today) > FRESH_DAYS
      ? [`reference/licenses.json: ${trade} was last verified on ${lastVerified}`]
      : [],
  );
}

export type Trades = z.infer<typeof tradesSchema>["trades"];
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
  const licenses = check("licenses.json", licensesSchema);
  if (trades && licenses) {
    const fail = (message: string) => errors.push(`reference/licenses.json: ${message}`);
    for (const trade of Object.keys(trades)) {
      if (!licenses[trade]) fail(`${trade} is missing`);
    }
    for (const [trade, license] of Object.entries(licenses)) {
      if (!trades[trade]) fail(`${trade} isn't in trades.json`);
      const facts = licenseFacts(license);
      const supported = new Set(license.sources.flatMap(({ supports }) => supports));
      for (const fact of facts) {
        if (!supported.has(fact)) fail(`${trade}: ${fact} has no source`);
      }
      for (const fact of supported) {
        if (!facts.includes(fact)) fail(`${trade}: a source supports "${fact}", which isn't filled in`);
      }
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

/** Every job code the trades use, with its title. */
export function socTitles(trades: Trades): Map<string, string> {
  return new Map(Object.values(trades).flatMap(({ soc }) => Object.entries(soc)));
}

function readJson(dir: string, name: string): unknown {
  const file = path.join(dir, name);
  if (!existsSync(file)) throw new Error("file is missing");
  return JSON.parse(readFileSync(file, "utf8"));
}

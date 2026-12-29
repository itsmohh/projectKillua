import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { confirmationExpires, daysBetween } from "./dates";
import { programFacts, providerFacts } from "./facts";
import { readDataFiles, type DataFile } from "./files";
import {
  FRESH_DAYS,
  LOW_COST_MAX_USD,
  STALE_DAYS,
} from "./limits";
import { comparablePrice } from "../format";
import { RUN_EVERY } from "../schedule/tiers";
import { REFERENCE_DIR, checkReference, readAid, readTrades, type Aid } from "./reference";
import {
  forceCheckSchema,
  programSchema,
  providerSchema,
  type Program,
  type Provider,
  type Source,
} from "./schema";

export type ValidationResult = {
  programs: number;
  providers: number;
  errors: string[];
  warnings: string[];
  /**
   * Listings that went out of date just because time passed. validate:data warns
   * about these so they never block unrelated PRs; the health report fails on them.
   */
  overdue: string[];
};

/** Checks every listing in a data folder. `today` is an ISO date (YYYY-MM-DD). */
export function validateData(
  dataDir: string,
  today: string,
  referenceDir = REFERENCE_DIR,
  /** Programs already re-checked, so force-check.json isn't waiting on them. */
  rechecked: ReadonlySet<string> = new Set(),
): ValidationResult {
  const errors = checkReference(referenceDir);
  // Skip trade checks if the list itself is broken, which is reported already.
  const trades = errors.length > 0 ? null : readTrades(referenceDir);
  const aid = errors.length > 0 ? null : readAid(referenceDir);
  const warnings: string[] = [];
  const overdue: string[] = [];

  const providerFiles = readDataFiles(dataDir, "providers");
  const programFiles = readDataFiles(dataDir, "programs");
  const providers = parseAll<Provider>(providerFiles, providerSchema, errors);
  const programs = parseAll<Program>(programFiles, programSchema, errors);

  // Compare against file names so one broken provider file doesn't also
  // report every program that uses it.
  const providerSlugs = new Set(providerFiles.map((file) => file.slug));

  for (const { file, record } of providers) {
    const fail = (message: string) => errors.push(`${file.path}: ${message}`);
    if (record.state !== file.state) {
      fail(`state is ${record.state} but the file is in the ${file.state} folder`);
    }
    checkSources(record.sources, providerFacts(record), fail);
    checkAge(record.lastVerified, today, file, errors, warnings, warnings);
    checkConfirmations(record.sources, today, file, errors, overdue);
  }

  for (const { file, record } of programs) {
    const fail = (message: string) => errors.push(`${file.path}: ${message}`);
    const { location } = record;
    if (location.state && location.state !== file.state) {
      fail(
        `location.state is ${location.state} but the file is in the ${file.state} folder`,
      );
    }
    if (!providerSlugs.has(record.providerSlug)) {
      fail(`provider "${record.providerSlug}" doesn't exist`);
    }
    for (const trade of record.trades) {
      if (trades && !(trade in trades)) {
        fail(`trade "${trade}" isn't in reference/trades.json`);
      }
      if (trades?.[trade]?.onHold) fail(`trade "${trade}" is on hold`);
    }
    for (const id of duplicates(record.offerings.map((o) => o.id))) {
      fail(`offering id "${id}" is used more than once`);
    }

    checkSources(record.sources, programFacts(record), fail);
    checkLowCost(record, fail);
    checkPublicProgram(record, fail);
    checkAge(
      record.lastVerified,
      today,
      file,
      errors,
      warnings,
      record.status === "published" ? overdue : warnings,
    );
    checkDeadlines(record, today, file, overdue);
    if (record.status !== "archived") {
      const isPublic = record.status !== "draft";
      checkConfirmations(record.sources, today, file, errors, isPublic ? overdue : warnings);
    }
  }

  checkForced(dataDir, today, new Set(programFiles.map((f) => f.slug)), aid, rechecked, errors, overdue);

  return {
    programs: programFiles.length,
    providers: providerFiles.length,
    errors,
    warnings,
    overdue,
  };
}

function parseAll<T extends { slug: string }>(
  files: DataFile[],
  schema: z.ZodType<T>,
  errors: string[],
) {
  // Slugs match file names, so a repeat can only come from another state.
  for (const slug of duplicates(files.map((file) => file.slug))) {
    const paths = files.filter((file) => file.slug === slug);
    errors.push(
      `slug "${slug}" is used more than once: ${paths.map((f) => f.path).join(", ")}`,
    );
  }

  return files.flatMap((file) => {
    let json: unknown;
    try {
      json = JSON.parse(file.text);
    } catch (error) {
      errors.push(`${file.path}: not valid JSON (${(error as Error).message})`);
      return [];
    }

    const result = schema.safeParse(json);
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path.join(".") || "file";
        errors.push(`${file.path}: ${field}: ${issue.message}`);
      }
      return [];
    }
    if (result.data.slug !== file.slug) {
      errors.push(
        `${file.path}: slug is "${result.data.slug}" but must match the file name`,
      );
    }
    return [{ file, record: result.data }];
  });
}

/** Every fact needs a source, and every source must point at a real fact. */
function checkSources(
  sources: Source[],
  facts: string[],
  fail: (message: string) => void,
) {
  const supported = new Set(sources.flatMap((source) => source.supports));
  for (const fact of facts) {
    if (!supported.has(fact)) fail(`${fact} has no source`);
  }
  for (const field of supported) {
    if (!facts.includes(field)) {
      fail(`a source supports "${field}", which isn't a filled-in fact`);
    }
  }
}

/** Closed programs are still shown on the site, so they need the same basics. */
function checkPublicProgram(
  program: Program,
  fail: (message: string) => void,
) {
  if (program.status !== "published" && program.status !== "closed") return;

  const required = {
    category: program.category,
    summary: program.summary,
    "howToApply.url": program.howToApply.url,
    lastVerified: program.lastVerified,
  };
  for (const [field, value] of Object.entries(required)) {
    if (value === null) fail(`${field} is required once a program is public`);
  }
  // The site then shows "Cost not confirmed". Only for these schools, see BUILD_PLAN.md.
  const costExplained =
    program.category === "vocational_high_school" &&
    /\b(free|costs?|tuition)\b/i.test(program.verificationNotes ?? "");
  if (program.cost.type === null && !costExplained) {
    fail("cost.type is required once a program is public, unless it's a vocational high school and verificationNotes says why it's missing");
  }
  // Pages tell people to ask, so this may be missing if someone wrote down why.
  if (program.location.format === null && program.verificationNotes === null) {
    fail("location.format is required once a program is public, unless verificationNotes says why it's missing");
  }

  if (program.category === "vocational_high_school") {
    if (program.eligibility.whoApplies === null) {
      fail("eligibility.whoApplies is required for a vocational high school");
    }
    const posted = program.offerings.some((o) => o.applicationDeadline || o.applicationDeadlineApprox);
    if (!posted && program.verificationNotes === null) {
      fail("a vocational high school needs its application deadline, or verificationNotes that say why it's missing");
    }
  }

  if (program.category === "summer_job") {
    if (program.cost.type !== "paid_to_learn") {
      fail("a summer_job has to be paid, so cost.type must be paid_to_learn");
    }
    // We list youth programs, not jobs that happen to be in the summer.
    if (program.eligibility.minAge !== null && program.eligibility.minAge > 18) {
      fail("a summer_job has to take people under 18, high school students or recent graduates");
    }
  }
  if (program.job && program.cost.stipendOrWage !== null) {
    fail("a summer_job's pay goes in job, so leave out cost.stipendOrWage");
  }

  if (
    program.status === "published" &&
    program.offerings.length > 0 &&
    program.offerings.every((offering) => offering.status === "closed")
  ) {
    fail(`every offering is closed, so the program's status should be "closed"`);
  }
}

/**
 * "Low cost" means $500 or less, and the listing has to give the price. A
 * program whose first course is cheap but costs more in full may stay "paid".
 */
function checkLowCost({ status, cost }: Program, fail: (message: string) => void) {
  const { type } = cost;
  const price = comparablePrice(cost);

  if (type === "low_cost" && price === null && status !== "draft") {
    fail("cost.type is low_cost, so it needs cost.tuitionUsd or cost.perCreditUsd");
  }
  if (type === "low_cost" && price !== null && price > LOW_COST_MAX_USD) {
    fail(`cost.type is low_cost but it costs $${price}, over the $${LOW_COST_MAX_USD} limit`);
  }
  const cheap = price !== null && price > 0 && price <= LOW_COST_MAX_USD;
  if (type === "paid" && cheap && !cost.hasHigherPrices) {
    fail(`cost.type is paid but it costs $${price}, so it should be low_cost`);
  }
}

function checkDeadlines(
  program: Program,
  today: string,
  file: DataFile,
  overdue: string[],
) {
  if (program.status !== "published" && program.status !== "closed") return;

  for (const { id, status, applicationDeadline } of program.offerings) {
    if (
      status !== "closed" &&
      applicationDeadline !== null &&
      applicationDeadline < today
    ) {
      overdue.push(
        `${file.path}: offering "${id}" is marked ${status} but its deadline (${applicationDeadline}) has passed`,
      );
    }
  }
}

/** Programs someone asked us to re-check by a certain day, and aid to re-check every run. */
function checkForced(
  dataDir: string,
  today: string,
  programSlugs: Set<string>,
  aid: Aid[] | null,
  rechecked: ReadonlySet<string>,
  errors: string[],
  overdue: string[],
) {
  const name = "state/force-check.json";
  const file = path.join(dataDir, name);
  if (!existsSync(file)) return;

  let json: unknown;
  try {
    json = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    errors.push(`${name}: not valid JSON (${(error as Error).message})`);
    return;
  }
  const result = forceCheckSchema.safeParse(json);
  if (!result.success) {
    for (const issue of result.error.issues) {
      errors.push(`${name}: ${issue.path.join(".") || "file"}: ${issue.message}`);
    }
    return;
  }
  for (const entry of result.data) {
    if ("aid" in entry) {
      const item = aid?.find(({ id }) => id === entry.aid);
      if (aid && !item) errors.push(`${name}: aid "${entry.aid}" doesn't exist`);
      if (item && daysBetween(item.lastVerified, today) > RUN_EVERY) {
        overdue.push(`${name}: re-check ${entry.aid} (last done ${item.lastVerified}): ${entry.reason}`);
      }
      continue;
    }
    const { program, checkBy, reason } = entry;
    if (!programSlugs.has(program)) {
      errors.push(`${name}: program "${program}" doesn't exist`);
    } else if (!rechecked.has(program) && (checkBy === null || checkBy <= today)) {
      overdue.push(
        `${name}: re-check ${program}${checkBy ? ` (due ${checkBy})` : ""}: ${reason}`,
      );
    }
  }
}

/** Written answers from a program only count for a while, then we ask again. */
function checkConfirmations(
  sources: Source[],
  today: string,
  file: DataFile,
  errors: string[],
  expired: string[],
) {
  for (const source of sources) {
    if (source.sourceType !== "provider_confirmation") continue;
    const { answeredBy, confirmedOn, supports } = source;
    if (confirmedOn > today) {
      errors.push(`${file.path}: confirmedOn (${confirmedOn}) is in the future`);
    } else if (confirmationExpires(confirmedOn) < today) {
      expired.push(
        `${file.path}: ask ${answeredBy} to confirm ${supports.join(", ")} again (last answered ${confirmedOn})`,
      );
    }
  }
}

/** `veryStale` is where records past the longer limit are reported. */
function checkAge(
  lastVerified: string | null,
  today: string,
  file: DataFile,
  errors: string[],
  warnings: string[],
  veryStale: string[],
) {
  if (lastVerified === null) return;
  const days = daysBetween(lastVerified, today);
  const message = `${file.path}: last verified ${days} days ago (${lastVerified})`;

  if (days < 0) {
    errors.push(`${file.path}: lastVerified (${lastVerified}) is in the future`);
  } else if (days > STALE_DAYS) {
    veryStale.push(message);
  } else if (days > FRESH_DAYS) {
    warnings.push(message);
  }
}

function duplicates(values: string[]) {
  return new Set(values.filter((value, i) => values.indexOf(value) !== i));
}

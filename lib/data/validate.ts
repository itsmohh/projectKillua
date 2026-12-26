import { z } from "zod";
import { confirmationExpires } from "./dates";
import { programFacts, providerFacts } from "./facts";
import { readDataFiles, type DataFile } from "./files";
import { REFERENCE_DIR, checkReference, readTrades } from "./reference";
import {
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

const WARN_AFTER_DAYS = 30;
const OVERDUE_AFTER_DAYS = 60;

/** Checks every listing in a data folder. `today` is an ISO date (YYYY-MM-DD). */
export function validateData(
  dataDir: string,
  today: string,
  referenceDir = REFERENCE_DIR,
): ValidationResult {
  const errors = checkReference(referenceDir);
  // Skip trade checks if the list itself is broken, which is reported already.
  const trades = errors.length > 0 ? null : readTrades(referenceDir);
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
    }
    for (const id of duplicates(record.offerings.map((o) => o.id))) {
      fail(`offering id "${id}" is used more than once`);
    }

    checkSources(record.sources, programFacts(record), fail);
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
    "location.format": program.location.format,
    "cost.type": program.cost.type,
    "howToApply.url": program.howToApply.url,
    lastVerified: program.lastVerified,
  };
  for (const [field, value] of Object.entries(required)) {
    if (value === null) fail(`${field} is required once a program is public`);
  }

  if (
    program.status === "published" &&
    program.offerings.length > 0 &&
    program.offerings.every((offering) => offering.status === "closed")
  ) {
    fail(`every offering is closed, so the program's status should be "closed"`);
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
  const days = (Date.parse(today) - Date.parse(lastVerified)) / 86_400_000;
  const message = `${file.path}: last verified ${days} days ago (${lastVerified})`;

  if (days < 0) {
    errors.push(`${file.path}: lastVerified (${lastVerified}) is in the future`);
  } else if (days > OVERDUE_AFTER_DAYS) {
    veryStale.push(message);
  } else if (days > WARN_AFTER_DAYS) {
    warnings.push(message);
  }
}

function duplicates(values: string[]) {
  return new Set(values.filter((value, i) => values.indexOf(value) !== i));
}
